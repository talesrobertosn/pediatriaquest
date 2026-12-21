#!/usr/bin/env python3
"""Cenário HD-2D dos vídeos do Orto Questões: o CENTRO CIRÚRGICO (09/12/2026).

Usado nos capítulos de tratamento cirúrgico (vias de acesso, técnicas, complicações) de qualquer área.
Arte original feita por código (numpy + PIL), na técnica de scripts/gerar_cena_atlas.py: pintada em pixel art
640 x 360, camada por camada (classe Camada, sementes fixas, rampas de 5 a 7 tons com pontilhado ordenado), e montada
em 3x (1920 x 1080) com a luz calculada por pixel: desfoque por camada, poças de luz, cone volumétrico com poeira,
bloom, mapeamento de tom, correção de cor, vinheta e grão.

A sala: abóbada de pedra com viga de madeira, reboco velho, azulejos verdes gastos (trincados, lascados, alguns
faltando), janela alta em arco com vitral de chumbo, pia de escovação de pedra com torneiras de cobre, aventais
pendurados, a mesa cirúrgica com o campo verde, o grande foco cirúrgico redondo de latão no teto (a luz principal,
fria e forte, com o cone sobre a mesa), o arco de radioscopia de latão e madeira com a tela acesa (fêmur com placa),
a prateleira com as caixas de implantes, duas lamparinas e, na frente, a mesa de instrumentos com a bandeja de inox
(martelo, osteótomo, afastadores de Hohmann, placa, parafusos na cuba e a furadeira manual de manivela).
Sem pessoas e sem sangue. Os 45% da esquerda ficam calmos e escuros (o vídeo escreve ali); os focos vão do centro
para a direita.

Gera public/pixel/videos/cirurgia-{manha,tarde,noite}.webp (1920 x 1080) e cirurgia-{hora}-960.webp (960 x 540).
Uso: python3 scripts/cenarios/video_cirurgia.py [manha] [tarde] [noite]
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
CHAO_Y = 208                      # parede encontra o piso
TETO_Y = 28                       # fim da abóbada / viga
AZ_Y = 104                        # começo dos azulejos
JANELA = (198, 36, 254, 122)      # x0, y0, x1, y1 do vão envidraçado
FOCO = (396, 79)                  # centro da face de baixo do foco cirúrgico
FOCO_R = (46, 11)                 # raios da face de baixo
MESA_TOPO = 224                   # borda de trás do tampo da mesa cirúrgica
MESA_FRENTE = 237                 # borda da frente do tampo
LAMPS = [(274, 137), (535, 121)]  # chamas das lamparinas
TELA = (571, 128, 625, 162)       # tela da radioscopia
ARCO = (500, 222, 62)             # centro e raio do arco em C
AMPOLA = (489, 291)               # ampola de raios (embaixo do arco)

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
REBOCO = rampa(["#25221e", "#332f29", "#423d34", "#524b3f", "#635a4b", "#766b58", "#8a7e66"])
AZUL = rampa(["#0b211c", "#123128", "#1a4235", "#235443", "#2f6853", "#407e66", "#5c9a7e"])  # azulejo verde
AZUL_F = rampa(["#0a1c22", "#11303a", "#1a4450", "#245868", "#33707e", "#4a8a94"])            # friso azul-petróleo
OCRE = rampa(["#3a2810", "#5a3e18", "#7e5a24", "#a07a36", "#c09a4e", "#dcbc70"])
REJUNTE = "#4c4a40"
MADEIRA = rampa(["#140b06", "#22130a", "#331d10", "#472a17", "#5c381f", "#744829", "#8e5c35"])
CARVALHO = rampa(["#1e140c", "#2e2014", "#42301e", "#584028", "#705234", "#8a6842", "#a68252"])
LATAO = rampa(["#2a1a06", "#4e320e", "#775018", "#a07226", "#c8983c", "#e6c066", "#fff0b8"])
COBRE = rampa(["#260c06", "#47190b", "#6e2c13", "#98441e", "#c0622e", "#e08c52", "#ffc08c"])
INOX = rampa(["#14161c", "#262a32", "#3e444e", "#5c646f", "#848d99", "#b2bac4", "#e8eef4"])
FERRO = rampa(["#09090c", "#131318", "#1d1d24", "#292932", "#383842", "#4a4a56", "#60606c"])
CAMPO = rampa(["#0a1e17", "#102c21", "#173c2d", "#204e3a", "#2b6249", "#3a785a", "#549272"])
COURO = rampa(["#1e0c06", "#34160a", "#4e2412", "#6a341c", "#864628", "#a05e38"])
MARMORE = rampa(["#2e2c2a", "#44413c", "#5c5850", "#767066", "#908a7e", "#aaa496", "#c6c0b0"])
PISO_A = rampa(["#1a1c1a", "#262924", "#33362f", "#41443b", "#505248", "#616256", "#737364"])
PISO_B = rampa(["#16201c", "#1d2b25", "#253830", "#2e463b", "#385448", "#446256"])
LINHO = rampa(["#3a3a30", "#56564a", "#727062", "#8e8a7a", "#aaa694", "#c6c0ac"])
TIJOLO = rampa(["#2a140e", "#3e1e14", "#54281a", "#6a3622", "#80462c", "#965838"])
VIDRO_GARRAFA = rampa(["#0c1a14", "#183026", "#26483a", "#386450", "#56846c"])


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


# ─────────────────────────────── Teto, parede e azulejos ───────────────────────────────
def parede() -> Camada:
    c = Camada()
    n_l, n_f = fbm(11, 40), ruido(12, 3)
    # Abóbada de pedra (y < 28): fiadas de blocos irregulares.
    fy = np.floor(Y / 6)
    off = (fy % 2) * 7 + hash2(fy, 3, 1) * 4
    bx = np.floor((X + off) / 15)
    junta = ((Y % 6) < 1) | (((X + off) % 15) < 1)
    tom = 0.32 + 0.18 * hash2(bx, fy, 2) + 0.12 * n_f - 0.22 * junta - 0.18 * (1 - Y / TETO_Y)
    c.r(Y < TETO_Y + 2, np.clip(tom, 0, 0.99), PEDRA)
    # Viga de madeira com cintas de ferro e rebites (y 7..22).
    veio = ruido(13, 18, 1)
    viga = rect(0, 7, W, 22)
    tv = 0.48 + 0.25 * (veio - 0.5) + 0.2 * (Y < 9) - 0.25 * (Y > 19) + 0.05 * n_f
    c.r(viga, np.clip(tv, 0, 0.99), MADEIRA)
    c.m(viga & (veio > 0.74) & (n_f > 0.4), "#0c0604", 0.55)  # rachas do veio
    c.m(rect(0, 22, W, 23), "#050304", 0.8)
    for xc in range(26, W, 74):
        cinta = rect(xc, 7, xc + 5, 22)
        c.r(cinta, np.clip(0.45 + 0.3 * (X == xc) - 0.3 * (X == xc + 4) + 0.1 * (Y < 9), 0, 0.99), FERRO)
        for yy in (10, 18):
            rebite(c, xc + 2, yy, FERRO)
    # Cornija de pedra sob a viga.
    c.r(rect(0, 23, W, 29), np.clip(0.55 - 0.08 * (Y - 23) + 0.06 * n_f, 0, 0.99), PEDRA)
    c.m(rect(0, 28, W, 29), "#000000", 0.6)
    # Reboco velho (y 29..96), com manchas, escorridos, falhas que mostram a pedra e rachaduras.
    reb = rect(0, 29, W, AZ_Y - 8)
    escorre = ruido(14, 6, 40)
    tr = 0.5 + 0.22 * (n_l - 0.5) + 0.1 * (n_f - 0.5) - 0.18 * (escorre > 0.7) * (1 - (Y - 29) / 70)
    tr -= 0.15 * np.clip((40 - Y) / 12, 0, 1)  # sombra embaixo da cornija
    c.r(reb, np.clip(tr, 0, 0.99), REBOCO)
    falha = reb & (fbm(15, 26) > 0.64)
    fy2 = np.floor(Y / 4)
    jj = ((Y % 4) < 1) | (((X + (fy2 % 2) * 5) % 10) < 1)
    tb = 0.5 + 0.22 * (hash2(np.floor((X + (fy2 % 2) * 5) / 10), fy2, 7) - 0.5) + 0.1 * (n_f - 0.5)
    c.r(falha, np.clip(tb, 0, 0.99), TIJOLO)
    c.m(falha & jj, "#2a241c")
    borda_f = falha & ~(np.roll(falha, 1, 0) & np.roll(falha, -1, 0) & np.roll(falha, 1, 1) & np.roll(falha, -1, 1))
    c.m(borda_f, "#968c72", 0.7)
    c.m(np.roll(borda_f, 1, 0) & falha, "#140e0a", 0.5)
    g = np.random.default_rng(16)
    for _ in range(9):  # rachaduras em zigue-zague
        x, y = g.uniform(10, W - 10), g.uniform(32, 60)
        pts = [(x, y)]
        for _k in range(int(g.integers(5, 11))):
            x += g.uniform(-3, 3)
            y += g.uniform(1.5, 4)
            pts.append((x, y))
        c.m(traco(pts) & reb, "#15120e", 0.75)
    # Friso de azulejos decorados (y 96..104) e o filete de acabamento.
    friso = rect(0, AZ_Y - 8, W, AZ_Y)
    fx = X % 8
    fyy = Y - (AZ_Y - 8)
    losango = (np.abs(fx - 3.5) + np.abs(fyy - 3.5)) <= 2.6
    centro = (np.abs(fx - 3.5) + np.abs(fyy - 3.5)) <= 1.0
    tf = 0.45 + 0.25 * ((fx < 2) & (fyy < 2)) - 0.15 * ((fx > 5) | (fyy > 5)) + 0.05 * n_f
    c.r(friso, np.clip(tf, 0, 0.99), AZUL_F)
    c.r(friso & losango, np.clip(0.55 + 0.2 * (fyy < 3), 0, 0.99), OCRE)
    c.r(friso & centro, 0.2, AZUL_F)
    c.m(friso & ((fx < 0.9) | (fyy < 0.9)), REJUNTE)
    c.r(rect(0, AZ_Y - 10, W, AZ_Y - 8), np.where(Y < AZ_Y - 9, 0.75, 0.35), AZUL)
    c.m(rect(0, AZ_Y - 11, W, AZ_Y - 10), "#0a0806", 0.5)
    # Azulejos verdes 8 x 8 (y 104..200): vidrado com degradê, brilho no canto, craquelado, lascas e faltas.
    az = rect(0, AZ_Y, W, CHAO_Y - 8)
    tx, ty = np.floor(X / 8), np.floor((Y - AZ_Y) / 8)
    ux, uy = X % 8, (Y - AZ_Y) % 8
    hz = hash2(tx, ty, 21)
    sujo = np.clip((Y - 150) / 60, 0, 1) * 0.12 + 0.08 * (n_l - 0.5)
    ta = 0.5 + 0.2 * (hz - 0.5) - 0.016 * (ux + uy - 7) - sujo + 0.05 * (ruido(26, 30) - 0.5)
    ta -= 0.07 * ((ux == 7) | (uy == 7))
    ta += 0.16 * ((ux == 1) & (uy == 1)) + 0.08 * ((ux == 2) & (uy == 1)) + 0.08 * ((ux == 1) & (uy == 2))
    c.r(az, np.clip(ta, 0, 0.99), AZUL)
    troca = az & (hash2(tx, ty, 27) > 0.93) & (ux > 0) & (uy > 0)   # azulejos trocados, de outro lote
    c.r(troca, np.clip(0.5 + 0.12 * ((ux < 3) & (uy < 3)) - 0.02 * (ux + uy - 7), 0, 0.99), rampa(["#2e3a2a", "#3e4c36", "#506044", "#647452", "#7a8a62"]))
    crac = az & (hash2(tx, ty, 22) > 0.7) & (((ux * 3 + uy * 5 + tx) % 7) == 0) & (ux > 0) & (uy > 0)
    c.m(crac, "#0e2a22", 0.55)
    c.m(az & ((ux < 1) | (uy < 1)), REJUNTE)
    c.m(az & ((ux < 1) | (uy < 1)) & (n_f > 0.55), "#2e2c24", 0.6)
    lasca = az & (hash2(tx, ty, 23) > 0.86) & (ux + uy < 3)
    c.m(lasca, "#7c7560")
    c.m(lasca & (ux + uy == 2), "#4a463a")
    falta = az & (hash2(tx, ty, 24) > 0.965) & (Y < 190)
    c.r(falta, np.clip(0.35 + 0.25 * n_f + 0.1 * ((X + Y) % 3 == 0), 0, 0.99), REBOCO)
    c.m(falta & ((ux < 1) | (uy < 1)), "#0a0806", 0.7)
    # Rodapé de azulejos escuros (y 200..208).
    rod = rect(0, CHAO_Y - 8, W, CHAO_Y)
    c.r(rod, np.clip(0.3 + 0.18 * (Y == CHAO_Y - 8) + 0.1 * hash2(np.floor(X / 12), 1, 25) - 0.04 * (Y - CHAO_Y + 8), 0, 0.99), AZUL_F)
    c.m(rod & ((X % 12) < 1), "#06100e")
    c.m(rect(0, CHAO_Y - 1, W, CHAO_Y), "#030504", 0.8)
    return c


def janela() -> tuple[Camada, Camada]:
    """Janela alta em arco: moldura de aduelas de pedra, vitral de losangos com chumbo, barras de ferro e peitoril.
    Devolve (albedo, emissivo)."""
    c, e = Camada(), Camada()
    x0, y0, x1, y1 = JANELA
    cx, rr = (x0 + x1) / 2, (x1 - x0) / 2
    cyA = y0 + rr

    def dentro(folga=0.0):
        arco = (Y < cyA) & (np.hypot(X + 0.5 - cx, Y + 0.5 - cyA) <= rr - folga)
        reto = (Y >= cyA) & (X >= x0 + folga) & (X < x1 - folga) & (Y < y1 - folga)
        return arco | reto

    vao = dentro(0)
    # Aduelas (blocos em leque) e ombreiras.
    fora = dentro(-7) & ~vao
    ang = np.arctan2(Y - cyA, X - cx)
    bloco = np.where(Y < cyA, np.floor((ang + math.pi) / (math.pi / 9)), 20 + np.floor((Y - cyA) / 7))
    hb = hash2(bloco, X > cx, 31)
    rad = np.hypot(X - cx, Y - cyA)
    ta = 0.45 + 0.2 * hb + 0.15 * (X < cx) - 0.12 * (Y > cyA) * (X > cx)
    junta = np.where(Y < cyA, np.abs(((ang + math.pi) % (math.pi / 9)) - 0.0) < 0.035, ((Y - cyA) % 7) < 1)
    c.r(fora, np.clip(ta - 0.3 * junta + 0.08 * ruido(32, 2), 0, 0.99), PEDRA)
    c.m(fora & (np.abs(rad - (rr + 7)) < 0.8) & (Y < cyA), "#060508", 0.6)
    # Profundidade do vão (a espessura da parede, lado direito em sombra).
    c.r(vao & ~dentro(3), np.where(X > cx, 0.12, 0.3), PEDRA)
    # Vidro: losangos de chumbo; cada vidrinho com um tom e transparência próprios.
    vid = dentro(3)
    u, v = (X - cx) + (Y - y0), (X - cx) - (Y - y0)
    chumbo = ((u % 8) < 1) | ((v % 8) < 1)
    cel = hash2(np.floor(u / 8), np.floor(v / 8), 33)
    barra = (np.abs(X + 0.5 - cx) < 1.2) | (np.abs(Y - (y0 + 50)) < 1.0)
    c.m(vid & chumbo, "#121014")
    c.m(vid & barra, "#1c1a20")
    c.m(vid & barra & ((X + Y) % 4 == 0), "#3a3640")
    ceu = {"manha": ("#5a94d8", "#d8ecf6"), "tarde": ("#5a3a78", "#ffb46a"), "noite": ("#081430", "#203868")}[PERIODO]
    t = np.clip((Y - y0) / (y1 - y0), 0, 1)[:, :, None]
    sky = hexa(ceu[0]) * (1 - t) + hexa(ceu[1]) * t
    if PERIODO == "manha":
        nuv = fbm(34, 9)
        sky = sky * (1 - (nuv > 0.55)[:, :, None] * 0.5) + hexa("#ffffff") * (nuv > 0.55)[:, :, None] * 0.5
        d = np.hypot(X - (x0 + 14), Y - (y0 + 16))
        sky = sky + hexa("#fff4d0") * np.clip(1 - d / 16, 0, 1)[:, :, None] ** 2 * 0.9
    elif PERIODO == "tarde":
        nuv = ruido(35, 10, 3)
        faixa = (nuv > 0.6)[:, :, None]
        sky = sky * (1 - faixa * 0.4) + hexa("#ff8a5a") * faixa * 0.4
        d = np.hypot(X - (x1 - 16), Y - (y1 - 14))
        sky = sky + hexa("#ffd070") * np.clip(1 - d / 22, 0, 1)[:, :, None] ** 2 * 1.0
    else:
        g = np.random.default_rng(36)
        est = np.zeros((H, W), np.float32)
        for _ in range(40):
            est[int(g.uniform(y0, y1 - 20)), int(g.uniform(x0, x1))] = g.uniform(0.4, 1)
        sky = sky + hexa("#d0dcff") * est[:, :, None]
        d = np.hypot(X - (x0 + 17), Y - (y0 + 18))
        lua = (d < 5.2) & ~(np.hypot(X - (x0 + 19), Y - (y0 + 16.5)) < 4.6)
        sky = np.where(lua[:, :, None], hexa("#f4f2e0"), sky)
        sky = sky + hexa("#8aa0e0") * np.clip(1 - d / 18, 0, 1)[:, :, None] ** 2 * 0.4
    # Silhueta de telhados e uma torre (cidade lá fora).
    tel = Y > (y1 - 12 + 3 * np.sin(X * 0.45) - 8 * ((X > 230) & (X < 237)) - 4 * ((X > 207) & (X < 215)))
    sky = np.where(tel[:, :, None], hexa({"manha": "#7a8ca8", "tarde": "#3a2030", "noite": "#060a18"}[PERIODO]), sky)
    if PERIODO != "manha":
        for (px_, py_) in ((233, y1 - 17), (211, y1 - 12), (245, y1 - 7)):
            sky[py_, px_] = hexa("#ffcf7a")
    transp = (0.62 + 0.3 * cel)[:, :, None]
    tint = np.where((cel > 0.82)[:, :, None], hexa("#c8e0a0"), np.where((cel < 0.12)[:, :, None], hexa("#a8c8e8"), 1.0))
    em = vid & ~chumbo & ~barra
    e.c[em, :3] = (sky * transp * tint)[em]
    e.c[em, 3] = 1.0
    c.m(em, "#000000")  # o vidro é só emissivo; o albedo atrás é preto
    # Peitoril com um vaso de ervas e um frasco.
    c.r(rect(x0 - 6, y1, x1 + 6, y1 + 4), np.clip(0.62 - 0.12 * (Y - y1), 0, 0.99), PEDRA)
    c.m(rect(x0 - 5, y1 + 4, x1 + 5, y1 + 5), "#000000", 0.6)
    tubo(c, [(x0 + 9, y1 - 1), (x0 + 9, y1 - 6)], 3.2, COBRE, r1=2.6)
    for k in range(7):
        a = -math.pi / 2 + (k - 3) * 0.38
        c.m(traco([(x0 + 9, y1 - 7), (x0 + 9 + math.cos(a) * 7, y1 - 7 + math.sin(a) * 7)]), "#2e4a28")
        c.p(x0 + 9 + math.cos(a) * 7, y1 - 7 + math.sin(a) * 7, "#4e6e3a")
    tubo(c, [(x1 - 10, y1 - 1), (x1 - 10, y1 - 7)], 2.4, VIDRO_GARRAFA)
    tubo(c, [(x1 - 10, y1 - 8), (x1 - 10, y1 - 11)], 0.9, VIDRO_GARRAFA)
    c.p(x1 - 10, y1 - 12, "#5a3a20")
    return c, e


def pia() -> Camada:
    """Pia de escovação: cocho de mármore em dois pés, encanamento de cobre com registros, duas torneiras de pescoço
    de ganso com alavanca de cotovelo, saboneteira, escovas, toalha pendurada e um balde de madeira."""
    c = Camada()
    nf = ruido(41, 2)
    x0, x1, ytop = 28, 152, 160
    # Mancha de umidade nos azulejos atrás e abaixo das torneiras.
    for xt in (64, 116):
        c.m(elip(xt, 176, 10, 22) & (Y > 150) & (Y < 200), "#0a1410", 0.35)
    # Cano horizontal de cobre na parede com registros (volantes) e suportes.
    tubo(c, [(14, 128), (166, 128)], 1.6, COBRE)
    for xs in (22, 90, 158):
        c.r(rect(xs - 1, 126, xs + 2, 131), 0.35, FERRO)
    tubo(c, [(166, 128), (166, 210)], 1.6, COBRE)
    for xt in (64, 116):
        tubo(c, [(xt - 4, 128), (xt - 4, 136), (xt + 2, 136), (xt + 2, 126), (xt + 8, 120), (xt + 13, 124), (xt + 13, 152)],
             1.3, COBRE)
        tubo(c, [(xt + 13, 152), (xt + 13, 155)], 1.8, COBRE, base=0.1)
        c.m(elip(xt - 4, 133, 3.5, 3.5) & ~elip(xt - 4, 133, 2, 2), "#3a1a0a")
        c.m(elip(xt - 4, 133, 3, 3) & ~elip(xt - 4, 133, 2.2, 2.2), "#b85a2a")
        c.m(traco([(xt - 7, 133), (xt - 1, 133)]) | traco([(xt - 4, 130), (xt - 4, 136)]), "#7a3416")
        # Alavanca de cotovelo.
        tubo(c, [(xt + 2, 134), (xt + 14, 140)], 0.9, LATAO)
        tubo(c, [(xt + 14, 140), (xt + 17, 141)], 1.4, CARVALHO)
    # Cocho de mármore com veios, borda grossa, interior escuro e a água parada no fundo.
    vei = ruido(42, 7, 2)
    tampo = rect(x0, ytop, x1, ytop + 4)
    c.r(tampo, np.clip(0.7 - 0.12 * (Y - ytop) + 0.12 * (vei - 0.5), 0, 0.99), MARMORE)
    c.r(rect(x0 + 4, ytop, x1 - 4, ytop + 2), np.clip(0.18 + 0.1 * (vei - 0.5), 0, 0.99), MARMORE)  # boca
    c.m(rect(x0 + 6, ytop + 1, x1 - 6, ytop + 2), "#2a3a40", 0.7)
    frente = rect(x0, ytop + 4, x1, ytop + 22)
    tf = 0.55 + 0.15 * (vei - 0.5) - 0.012 * (Y - ytop) + 0.06 * (nf - 0.5)
    c.r(frente, np.clip(tf, 0, 0.99), MARMORE)
    c.m(frente & (np.abs(vei - 0.5) < 0.025), "#5a5650", 0.7)
    c.m(rect(x0, ytop + 4, x1, ytop + 5), "#e0dac8", 0.5)
    c.m(rect(x0, ytop + 21, x1, ytop + 22), "#1a1816", 0.8)
    c.m(rect(x0 + 3, ytop + 8, x1 - 3, ytop + 9), "#3a3830", 0.4)  # moldura entalhada
    c.m(rect(x0 + 3, ytop + 17, x1 - 3, ytop + 18), "#9a9484", 0.4)
    c.m((X - x0 > 10) & (X - x0 < 14) & (Y > ytop + 5) & (Y < ytop + 20) & (nf > 0.6), "#2e2c2a", 0.5)  # lasca
    # Pés de pedra.
    for xp in (38, 130):
        pe = rect(xp, ytop + 22, xp + 13, CHAO_Y + 4)
        c.r(pe, np.clip(0.42 + 0.25 * (X < xp + 2) - 0.2 * (X > xp + 10) + 0.08 * (nf - 0.5), 0, 0.99), MARMORE)
        c.m(rect(xp - 1, CHAO_Y + 1, xp + 14, CHAO_Y + 4), "#3e3a34")
    # Saboneteira de latão e uma barra de sabão; escova de unha com cerdas.
    c.r(elip(90, ytop - 1, 6, 1.6), 0.6, LATAO)
    c.r(rect(86, ytop - 4, 94, ytop - 1), np.clip(0.6 + 0.1 * (Y == ytop - 4), 0, 0.99), LINHO)
    c.r(rect(100, ytop - 3, 110, ytop - 1), 0.55, CARVALHO)
    for k in range(5):
        c.p(101 + 2 * k, ytop - 4, "#c8b890")
    # Prateleira de escovas acima da pia.
    c.r(rect(76, 110, 108, 113), np.clip(0.55 + 0.2 * (Y == 110), 0, 0.99), CARVALHO)
    c.m(rect(76, 113, 108, 114), "#000000", 0.5)
    for k in range(4):
        tubo(c, [(80 + 7 * k, 109), (80 + 7 * k, 102)], 2.2, VIDRO_GARRAFA if k % 2 else LINHO, base=0.05)
    # Toalha pendurada num gancho.
    tubo(c, [(160, 140), (163, 140)], 1.0, LATAO)
    tw = poly([(155, 141), (168, 141), (170, 176), (165, 179), (160, 176), (153, 178)])
    c.r(tw, np.clip(0.55 + 0.18 * np.sin((X - 150) * 0.9) - 0.006 * (Y - 141), 0, 0.99), LINHO)
    c.m(tw & (np.abs(Y - 170) < 1), "#5a6a5a", 0.6)
    # Balde de madeira com aros de ferro.
    bal = poly([(60, 191), (80, 191), (78, 212), (62, 212)])
    aduela = (X - 60) % 4 < 1
    c.r(bal, np.clip(0.5 + 0.2 * (X < 64) - 0.2 * (X > 75) - 0.2 * aduela, 0, 0.99), CARVALHO)
    for ya in (194, 207):
        c.r(bal & (np.abs(Y - ya) < 1.1), 0.45, FERRO)
    c.r(elip(70, 191, 10, 2), 0.15, CARVALHO)
    c.r(elip(70, 191.4, 8.5, 1.3), 0.25, rampa(["#0c1a20", "#1a2e36", "#2a4450"]))
    return c


def aventais() -> Camada:
    """Cabideiro de parede com dois aventais verdes e uma touca pendurados (sem gente)."""
    c = Camada()
    c.r(rect(170, 112, 196, 116), np.clip(0.55 + 0.25 * (Y == 112), 0, 0.99), CARVALHO)
    for xg in (175, 190):
        tubo(c, [(xg, 116), (xg, 120), (xg + 2, 121)], 0.9, LATAO)
    # Avental 1 (comprido, verde) com pregas.
    a1 = poly([(170, 119), (180, 119), (183, 140), (185, 182), (177, 185), (168, 183), (166, 150)])
    pr = np.sin((X - 166) * 1.1 + (Y - 119) * 0.05)
    c.r(a1, np.clip(0.42 + 0.18 * pr - 0.004 * (Y - 119), 0, 0.99), CAMPO)
    c.m(a1 & (np.abs(Y - 145) < 1), "#08201a", 0.6)  # cordão
    tubo(c, [(172, 146), (169, 160)], 0.6, LINHO)
    # Avental 2, mais curto, e a touca.
    a2 = poly([(185, 120), (195, 120), (198, 160), (193, 170), (184, 168), (183, 140)])
    c.r(a2, np.clip(0.35 + 0.16 * np.sin((X - 183) * 1.3) - 0.004 * (Y - 120), 0, 0.99), CAMPO)
    c.contornar("#04100c", 0.8)
    c.r(elip(191, 121, 4.5, 3), np.clip(0.55 - (Y - 121) * 0.1, 0, 0.99), LINHO)
    return c


def prateleira() -> Camada:
    """Estante de parede com as caixas de implantes: caixas de inox com plaqueta de latão, caixas de madeira marcadas,
    potes de vidro com parafusos e um rolo de linho."""
    c = Camada()
    x0, x1 = 552, 638
    veio = ruido(51, 10, 1)
    for yp in (64, 96):
        tab = rect(x0, yp, x1, yp + 3)
        c.r(tab, np.clip(0.5 + 0.28 * (Y == yp) - 0.2 * (Y == yp + 2) + 0.15 * (veio - 0.5), 0, 0.99), CARVALHO)
        c.m(rect(x0 + 2, yp + 3, x1 - 2, yp + 5), "#000000", 0.45)
        for xm in (x0 + 6, x1 - 8):  # mão-francesa de ferro
            tubo(c, [(xm, yp + 3), (xm, yp + 11), (xm + 4, yp + 3)], 0.8, FERRO)
    g = np.random.default_rng(52)
    tampas = [rampa(["#1a2a30", "#2a4450", "#3a6070", "#5a8090"]), rampa(["#3a1218", "#5a1e26", "#7a2e36", "#9a4a4e"]),
              rampa(["#3a2c0e", "#5a4618", "#7e6424", "#a08440"]), rampa(["#1e3020", "#2e4a30", "#426a44", "#5e8a5c"])]
    for yp in (64, 96):
        x = x0 + 2
        while x < x1 - 8:
            tipo = g.integers(0, 4)
            w = int(g.integers(11, 17))
            h = int(g.integers(11, 18))
            if x + w > x1 - 2:
                break
            caixa = rect(x, yp - h, x + w, yp)
            if tipo <= 1:  # inox com escovado horizontal
                esc = ruido(53 + x, 6, 0.6)
                c.r(caixa, np.clip(0.5 + 0.22 * (X == x) - 0.22 * (X == x + w - 1) + 0.12 * (esc - 0.5) - 0.012 * (Y - yp + h), 0, 0.99), INOX)
                tam = rect(x - 1, yp - h - 2, x + w + 1, yp - h + 1)
                c.r(tam, np.clip(0.55 + 0.3 * (Y == yp - h - 2), 0, 0.99), tampas[int(g.integers(0, 4))])
                pl = rect(x + 3, yp - h + 4, x + w - 3, yp - h + 7)
                c.r(pl, np.clip(0.6 + 0.2 * (Y == yp - h + 4), 0, 0.99), LATAO)
                for k in range(x + 4, x + w - 4, 2):
                    c.p(k, yp - h + 5, "#4e320e", 0.8)
                rebite(c, x + 1, yp - 3, INOX)
                rebite(c, x + w - 3, yp - 3, INOX)
            elif tipo == 2:  # madeira, com número a fogo
                c.r(caixa, np.clip(0.5 + 0.2 * (X == x) - 0.25 * (X >= x + w - 1) + 0.15 * (veio - 0.5) - 0.2 * (((Y - yp) % 5) == 0), 0, 0.99), MADEIRA)
                c.r(rect(x - 1, yp - h - 1, x + w + 1, yp - h + 1), 0.62, MADEIRA)
                for k in range(3):
                    c.p(x + 4 + k * 2, yp - h / 2, "#140b06")
                    c.p(x + 4 + k * 2, yp - h / 2 + 1, "#140b06")
                c.r(rect(x + w - 4, yp - 5, x + w - 2, yp - 3), 0.6, LATAO)
            else:  # pote de vidro com parafusos
                cx = x + w / 2
                pot = elip(cx, yp - h / 2, w / 2 - 1, h / 2) & (Y < yp) & (Y > yp - h + 2)
                c.r(pot, np.clip(0.35 + 0.1 * np.sin(X), 0, 0.99), VIDRO_GARRAFA, a=0.75)
                for k in range(10):
                    px_, py_ = cx + g.uniform(-w / 2 + 3, w / 2 - 3), yp - g.uniform(2, h * 0.55)
                    c.p(px_, py_, "#c8ccd4")
                    c.p(px_ + 1, py_, "#6a707a")
                c.m(pot & (X == int(cx - w / 4)), "#e8f8f0", 0.45)
                c.r(rect(cx - w / 2 + 2, yp - h, cx + w / 2 - 2, yp - h + 2), 0.55, LATAO)
            c.m(rect(x, yp - 1, x + w, yp), "#000000", 0.4)
            x += w + 1
    # Rolo de linho deitado na de cima.
    tubo(c, [(x0 + 4, 32), (x0 + 22, 32)], 4, LINHO)
    c.m(elip(x0 + 22, 32, 1.6, 4), "#c6c0ac")
    c.m(elip(x0 + 22, 32, 0.6, 1.4), "#56564a")
    # Prateleira de cima (y 36) com um tabuleiro de etiquetas.
    tab = rect(x0, 36, x1, 39)
    c.r(tab, np.clip(0.5 + 0.28 * (Y == 36) - 0.2 * (Y == 38), 0, 0.99), CARVALHO)
    c.r(rect(x0 + 30, 22, x0 + 60, 36), np.clip(0.48 + 0.2 * (X == x0 + 30) - 0.03 * (Y - 22), 0, 0.99), INOX)
    c.r(rect(x0 + 29, 20, x0 + 61, 23), 0.6, tampas[0])
    c.r(rect(x0 + 64, 26, x0 + 82, 36), np.clip(0.45 + 0.15 * (veio - 0.5), 0, 0.99), MADEIRA)
    c.contornar("#060404", 0.55)
    return c


def lamparinas() -> tuple[Camada, Camada]:
    """Duas lamparinas de parede: suporte de ferro forjado com voluta, reservatório de latão, chaminé de vidro e a
    chama (emissiva, apagada de manhã)."""
    c, e = Camada(), Camada()
    for i, (fx, fy) in enumerate(LAMPS):
        # Placa na parede e braço com voluta.
        c.r(elip(fx - 11, fy + 6, 2.5, 5), np.clip(0.5 - (Y - fy - 6) * 0.06, 0, 0.99), FERRO)
        tubo(c, [(fx - 10, fy + 4), (fx - 4, fy + 3), (fx, fy - 6)], 0.8, FERRO)
        tubo(c, [(fx - 9, fy + 8), (fx - 7, fy + 11), (fx - 4, fy + 10), (fx - 5, fy + 8)], 0.6, FERRO)
        tubo(c, [(fx, fy - 6), (fx, fy - 9)], 0.6, FERRO)
        # Chapéu e chaminé.
        c.r(poly([(fx - 4, fy - 5), (fx + 5, fy - 5), (fx + 3, fy - 7), (fx - 2, fy - 7)]), 0.5, LATAO)
        cham = rect(fx - 2, fy - 4, fx + 3, fy + 4)
        c.m(cham, "#2a3a38", 0.35)
        c.m(cham & (X == fx - 2), "#d8f0e8", 0.55)
        c.m(cham & (X == fx + 2), "#ffffff", 0.18)
        # Reservatório de latão e o pé.
        c.r(elip(fx + 0.5, fy + 6, 4.5, 2.6), np.clip(0.55 - (X - fx) * 0.08 - (Y - fy - 6) * 0.1, 0, 0.99), LATAO)
        c.r(rect(fx - 3, fy + 4, fx + 4, fy + 5), 0.75, LATAO)
        c.r(rect(fx - 1, fy + 8, fx + 2, fy + 10), 0.35, LATAO)
        if PERIODO != "manha":
            e.m(elip(fx + 0.5, fy + 0.5, 1.2, 2.6), "#ff9a3a")
            e.m(elip(fx + 0.5, fy + 1.2, 0.8, 1.5), "#ffe27a")
            e.p(fx + 0.5, fy + 2, "#ffffff")
            e.p(fx + 0.5, fy + 3, "#5a7aff", 0.7)
        else:
            c.p(fx + 0.5, fy + 2, "#1a1008")
    return c, e


def painel() -> Camada:
    """Quadro de ferramentas na parede: tábua com cravos de ferro, a serra de arco para osso, três goivas e formões."""
    c = Camada()
    x0, y0, x1, y1 = 484, 42, 544, 94
    veio = ruido(55, 9, 1)
    tab = rect(x0, y0, x1, y1)
    c.r(tab, np.clip(0.42 + 0.18 * (veio - 0.5) - 0.12 * (((X - x0) % 15) < 1), 0, 0.99), CARVALHO)
    c.r(rect(x0 - 2, y0 - 2, x1 + 2, y0 + 1), np.clip(0.6 + 0.25 * (Y == y0 - 2), 0, 0.99), MADEIRA)
    c.r(rect(x0 - 2, y1 - 1, x1 + 2, y1 + 2), np.clip(0.45 - 0.15 * (Y - y1), 0, 0.99), MADEIRA)
    for (qx, qy) in ((x0 + 1, y0 + 3), (x1 - 3, y0 + 3), (x0 + 1, y1 - 4), (x1 - 3, y1 - 4)):
        rebite(c, qx, qy, FERRO)
    # Serra de arco: arco de ferro, lâmina dentada e cabo de madeira.
    tubo(c, [(490, 54), (500, 49), (512, 54)], 0.8, FERRO)
    c.m(rect(489, 54, 499, 55), "#2a2a30")
    tubo(c, [(490, 54), (490, 80)], 0.9, FERRO)
    tubo(c, [(512, 54), (512, 80)], 0.9, FERRO)
    c.r(rect(491, 77, 512, 80), np.where(Y == 77, 0.85, 0.55), INOX)
    for k in range(491, 512, 2):
        c.p(k, 80, "#b2bac4")
    tubo(c, [(512, 80), (514, 88)], 2.0, CARVALHO)
    c.p(501, 48, "#60606c")
    # Goivas e formões pendurados (cabo de madeira com virola de latão, lâmina de aço).
    for k, (xg, comp, larg) in enumerate(((521, 34, 1.2), (528, 30, 1.6), (536, 36, 1.0))):
        c.p(xg, y0 + 4, "#60606c")
        tubo(c, [(xg, y0 + 6), (xg, y0 + 16)], 1.9, CARVALHO)
        c.r(rect(xg - 2, y0 + 16, xg + 3, y0 + 18), 0.7, LATAO)
        tubo(c, [(xg, y0 + 18), (xg, y0 + comp)], larg, INOX)
        c.m(rect(xg - 1, y0 + comp, xg + 2, y0 + comp + 2), "#b2bac4")
    c.contornar("#060404", 0.55)
    return c


def degrau() -> Camada:
    """Degrau de madeira de dois andares (para o cirurgião alcançar a mesa), com o tampo gasto e cantoneiras."""
    c = Camada()
    veio = ruido(57, 9, 1)
    for (x0, x1, yt, yb_) in ((500, 548, 310, 336), (506, 542, 298, 310)):
        topo = rect(x0, yt, x1, yt + 3)
        c.r(topo, np.clip(0.72 + 0.22 * (Y == yt) + 0.15 * (veio - 0.5) + 0.1 * np.exp(-((X - (x0 + x1) / 2) / 10) ** 2), 0, 0.99), CARVALHO)
        fr = rect(x0 + 1, yt + 3, x1 - 1, yb_)
        c.r(fr, np.clip(0.5 + 0.14 * (veio - 0.5) - 0.2 * (((Y - yt) % 6) < 1) - 0.1 * (Y > yb_ - 3), 0, 0.99), CARVALHO)
        c.m(fr & (X == x0 + 1), "#a68252", 0.5)
        for qx in (x0 + 1, x1 - 5):
            c.r(rect(qx, yt + 3, qx + 4, yt + 6), 0.55, FERRO)
    c.m(rect(518, 324, 530, 330), "#0a0604", 0.7)  # pegador vazado
    c.contornar("#050302", 0.6)
    return c


# ─────────────────────────────── Piso ───────────────────────────────
def chao() -> Camada:
    """Piso de lajotas de pedra em perspectiva, em xadrez de dois tons, com rejunte, desgaste no caminho da mesa,
    rachaduras, um ralo de latão e a borda de pedra junto à parede."""
    c = Camada()
    vx, vy = 396.0, -120.0
    piso = Y >= CHAO_Y
    dy = np.maximum(Y + 0.5 - vy, 1)
    u = vx + (X + 0.5 - vx) * (H - vy) / dy           # coordenada no rodapé da imagem
    z = 1.0 / dy                                          # profundidade
    z0, z1 = 1 / (CHAO_Y - vy), 1 / (H - vy)
    fila = (z0 - z) / (z0 - z1) * 7.2                      # filas de lajotas
    lu = 34.0
    col = np.floor(u / lu)
    lin = np.floor(fila)
    du, dv = (u / lu) % 1, fila % 1
    xadrez = ((col + lin) % 2) == 0
    hz = hash2(col, lin, 61)
    n = ruido(62, 3)
    gasto = np.exp(-((X - 396) / 120) ** 2 - ((Y - 300) / 50) ** 2)
    ta = 0.42 + 0.16 * (hz - 0.5) + 0.12 * (n - 0.5) + 0.05 * (1 - dv) + 0.1 * gasto
    ta -= 0.1 * np.clip((CHAO_Y + 20 - Y) / 20, 0, 1)
    c.r(piso & xadrez, np.clip(ta, 0, 0.99), PISO_A)
    c.r(piso & ~xadrez, np.clip(ta + 0.08, 0, 0.99), PISO_B)
    # Rejunte (fica mais fino ao longe) e a quina gasta que pega luz.
    esc = (Y - vy) / (H - vy)
    rj = (du < 0.9 / (lu * esc)) | (dv < 0.06 + 0.06 * (1 - esc))
    c.m(piso & rj, "#0c0e0c")
    quina = (~rj) & ((du < 2.2 / (lu * esc)) | (dv < 0.13 + 0.06 * (1 - esc)))
    c.m(piso & quina, "#9a9a88", 0.12)
    # Manchas de pedra (fósseis e pontos), rachaduras e lascas.
    c.m(piso & (ruido(63, 1.3) > 0.82), "#000000", 0.18)
    c.m(piso & (ruido(64, 1.6) < 0.1), "#c8c8b0", 0.08)
    g = np.random.default_rng(65)
    for _ in range(14):
        x, y = g.uniform(0, W), g.uniform(CHAO_Y + 4, H)
        pts = [(x, y)]
        for _k in range(int(g.integers(3, 8))):
            x += g.uniform(-5, 5)
            y += g.uniform(-2, 2)
            pts.append((x, y))
        c.m(traco(pts) & piso, "#0a0a08", 0.6)
    # Ralo de latão com grelha (no chão do lado calmo).
    ralo = elip(232, 300, 13, 4.2)
    c.r(ralo, np.clip(0.45 + 0.25 * (Y < 299), 0, 0.99), LATAO)
    c.m(ralo & elip(232, 300, 10.5, 3.1), "#0a0806")
    for k in range(-4, 5):
        c.m(ralo & elip(232, 300, 10.5, 3.1) & (np.abs(X - 232 - k * 2.3) < 0.5), "#6a4a1c")
    # Faixa de pedra junto à parede.
    c.r(rect(0, CHAO_Y, W, CHAO_Y + 3), np.clip(0.3 + 0.15 * (Y == CHAO_Y + 2), 0, 0.99), PEDRA)
    return c


# ─────────────────────────────── Mesa cirúrgica ───────────────────────────────
def mesa_cirurgica() -> Camada:
    """Mesa de operação: base em cruz com rodízios, coluna de latão com anéis e manivela de altura, chassi de ferro e o
    campo verde caindo pela frente em pregas, com a pilha de compressas dobradas, o travesseiro e as correias."""
    c = Camada()
    nf = ruido(71, 2)
    # Base em cruz (madeira escura com ferragens) e rodízios.
    base = poly([(334, 294), (458, 294), (464, 304), (328, 304)])
    c.r(base, np.clip(0.42 + 0.2 * (Y < 296) - 0.15 * (Y > 301) + 0.08 * (nf - 0.5), 0, 0.99), MADEIRA)
    c.r(base & (Y < 295), 0.8, MADEIRA)
    c.r(rect(328, 304, 464, 306), 0.2, MADEIRA)
    for xr in (336, 456):
        c.r(rect(xr - 4, 296, xr + 5, 301), 0.5, FERRO)
        rebite(c, xr - 2, 298, FERRO)
        tubo(c, [(xr, 306), (xr, 308)], 1.2, FERRO)
        c.r(elip(xr, 310, 3.2, 3.2), np.clip(0.5 - (X - xr) * 0.1 - (Y - 310) * 0.1, 0, 0.99), LATAO)
        c.m(elip(xr, 310, 1, 1), "#2a1a06")
    # Coluna de latão com anéis e a manivela.
    col = rect(389, 266, 403, 296)
    cx = (X - 396) / 7
    c.r(col, np.clip(0.5 - 0.42 * cx - 0.15 * cx ** 4, 0, 0.99), LATAO)
    for ya in (270, 281, 292):
        c.r(rect(387, ya, 405, ya + 2), np.clip(0.6 - 0.4 * (X - 396) / 9 + 0.2 * (Y == ya), 0, 0.99), LATAO)
    c.m(col & (np.abs(X - 393) < 0.5) & ((Y % 3) == 0), "#fff0b8", 0.5)
    c.r(rect(386, 266, 406, 268), np.clip(0.6 - 0.4 * (X - 396) / 10 + 0.2 * (Y == 266), 0, 0.99), LATAO)
    tubo(c, [(403, 286), (414, 286), (414, 279)], 0.9, FERRO)
    tubo(c, [(414, 279), (418, 279)], 1.4, CARVALHO)
    # Chassi de ferro aparecendo nas pontas, embaixo do campo.
    c.r(rect(300, 258, 492, 266), np.clip(0.35 + 0.2 * (Y == 258) + 0.06 * (nf - 0.5), 0, 0.99), FERRO)
    for xq in (304, 486):
        tubo(c, [(xq, 262), (xq, 268)], 1.4, FERRO)
    # Tampo (o campo por cima): superfície levemente em perspectiva.
    topo = poly([(304, MESA_TOPO), (486, MESA_TOPO), (494, MESA_FRENTE), (296, MESA_FRENTE)])
    rugas = ruido(72, 6, 2)
    tt = 0.62 + 0.12 * (rugas - 0.5) + 0.04 * ((X + Y) % 2) - 0.08 * (Y < MESA_TOPO + 2)
    c.r(topo, np.clip(tt, 0, 0.99), CAMPO)
    c.m(topo & (np.abs(rugas - 0.5) < 0.02), "#0b2e25", 0.6)
    # Vincos do campo passado e dobrado (linhas de dobra em cruz) e rugas finas.
    c.m(topo & (np.abs(X - 396) < 0.6), "#153e35", 0.5)
    c.m(topo & (np.abs(X - 350) < 0.6), "#153e35", 0.35)
    c.m(topo & (np.abs(X - 442) < 0.6), "#153e35", 0.35)
    c.m(topo & (np.abs(X - 397) < 0.6), "#549272", 0.35)
    for (ax_, ay_, bx_, by_) in ((360, 228, 372, 233), (420, 227, 436, 231), (380, 234, 392, 232)):
        c.m(traco([(ax_, ay_), (bx_, by_)]), "#173c2d", 0.55)
        c.m(traco([(ax_, ay_ - 1), (bx_, by_ - 1)]), "#549272", 0.4)
    # Travesseiro sob o campo (cabeceira à direita, dentro do arco): volume claro em cima, sombra embaixo.
    dtr = np.hypot((X - 466) / 15, (Y - MESA_TOPO - 6) / 5.5)
    trav = (dtr < 1) & (Y <= MESA_FRENTE)
    c.r(trav, np.clip(0.95 - 0.5 * dtr - 0.05 * (Y - MESA_TOPO - 3) + 0.04 * ((X + Y) % 2), 0, 0.99), CAMPO)
    c.m(trav & (dtr > 0.8) & (Y > MESA_TOPO + 7), "#102c21", 0.5)
    # Pilha de compressas dobradas na ponta esquerda (três, com a dobra redonda na frente).
    for k in range(3):
        yb = MESA_TOPO + 2 - k * 3
        dob = poly([(311 + k, yb), (339 + k, yb), (340 + k, yb + 3), (310 + k, yb + 3)])
        c.r(dob, np.clip(0.6 + 0.3 * (Y == yb) - 0.25 * (Y == yb + 2) + 0.06 * k, 0, 0.99), CAMPO)
        c.m(dob & (X == 340 + k), "#0a1e17", 0.7)
        c.m(dob & (Y == yb + 1) & ((X % 4) == 0), "#549272", 0.5)
    # Campo caindo pela frente: pregas, barra irregular e a dobra da quina (claro).
    hem = 268 + 2.5 * np.sin(X * 0.23) + 1.8 * np.sin(X * 0.071 + 1) + 1.2 * np.sin(X * 0.53)
    qx = np.clip((X - 296) / 198, 0, 1)
    caida = (Y >= MESA_FRENTE) & (Y < hem) & (X >= 294 - (Y - MESA_FRENTE) * 0.18) & (X < 496 + (Y - MESA_FRENTE) * 0.18)
    prega = np.sin(X * 0.42 + 1.3 * np.sin(X * 0.11)) * np.clip((Y - MESA_FRENTE) / 14, 0.15, 1)
    tc = 0.5 + 0.2 * prega - 0.009 * (Y - MESA_FRENTE) + 0.03 * (nf - 0.5) + 0.04 * ((X + Y) % 2)
    c.r(caida, np.clip(tc, 0, 0.99), CAMPO)
    c.m(caida & (prega < -0.75), "#06201a", 0.45)
    c.r(rect(294, MESA_FRENTE, 496, MESA_FRENTE + 2), 0.86, CAMPO)
    barra = caida & (Y > hem - 2.5)
    c.r(barra, np.clip(0.3 + 0.12 * prega, 0, 0.99), CAMPO)
    c.m(caida & (np.abs(Y - (hem - 4)) < 0.5) & ((X % 2) == 0), "#45a084", 0.5)  # pesponto da barra
    # Ponta esquerda: o campo dobra para a lateral.
    lado = poly([(296, MESA_FRENTE), (304, MESA_TOPO), (300, 262), (293, 266)])
    c.r(lado, np.clip(0.3 + 0.1 * np.sin(Y * 0.6), 0, 0.99), CAMPO)
    # Correias de couro com fivela de latão caindo pela frente.
    for xc in (356, 436):
        cor = rect(xc, MESA_FRENTE - 1, xc + 4, 262)
        c.r(cor, np.clip(0.5 + 0.2 * (X == xc) - 0.2 * (X == xc + 3) + 0.1 * (nf - 0.5), 0, 0.99), COURO)
        for yy in range(MESA_FRENTE + 3, 262, 4):
            c.p(xc + 1.5, yy, "#140804")
        c.r(rect(xc - 1, 248, xc + 5, 254) & ~rect(xc + 1, 250, xc + 3, 252), np.clip(0.6 - 0.1 * (X - xc), 0, 0.99), LATAO)
        c.m(rect(xc, 262, xc + 4, 263) & (X != xc + 3), "#1e0c06")
    c.contornar("#040a08", 0.6)
    return c


# ─────────────────────────────── Foco cirúrgico ───────────────────────────────
def foco() -> tuple[Camada, Camada]:
    """O grande foco redondo: rosácea no teto, braço articulado com mola e contrapeso, cúpula de latão rebitada com
    aletas de ventilação, aro de ferro e a face de baixo com oito lentes em volta de uma central e a manopla."""
    c, e = Camada(), Camada()
    fx, fy = FOCO
    rx, ry = FOCO_R
    # Roldana de tração presa na viga: corda e os pesos de ferro fundido (tração esquelética, em repouso).
    tubo(c, [(330, 22), (330, 27)], 1.0, FERRO)
    c.r(elip(330, 31, 4.6, 4.6), np.clip(0.55 - (X - 330) * 0.08 - (Y - 31) * 0.08, 0, 0.99), LATAO)
    c.m(elip(330, 31, 3.0, 3.0) & ~elip(330, 31, 1.2, 1.2), "#4e320e", 0.6)
    c.r(elip(330, 31, 1.0, 1.0), 0.9, LATAO)
    corda = rampa(["#3a3226", "#5e5440", "#8a7c5e", "#b0a07a"])
    tubo(c, [(334.5, 31), (334.5, 92)], 0.8, corda)
    for yy in range(33, 92, 2):
        c.p(334.5, yy, "#3a3226", 0.6)
    tubo(c, [(334.5, 92), (334.5, 96)], 0.6, FERRO)
    for k, (yy, rr) in enumerate(((98, 7.0), (102.5, 7.0), (107, 5.5))):
        c.r(elip(334.5, yy + 1.8, rr, 1.8), 0.15, FERRO)
        disco = rect(334.5 - rr, yy - 1.8, 334.5 + rr + 0.5, yy + 1.8)
        c.r(disco, np.clip(0.5 - 0.42 * (X - 334.5) / rr + 0.15 * (Y < yy - 0.5), 0, 0.99), FERRO)
        c.r(elip(334.5, yy - 1.8, rr, 1.6), np.clip(0.78 - 0.3 * (X - 334.5) / rr, 0, 0.99), FERRO)
    c.m(rect(331, 102.5, 338, 103.5), "#c8c0a0", 0.45)  # o número do peso gravado
    # Rosácea presa na viga e braço.
    c.r(elip(444, 23, 9, 2.6), np.clip(0.55 - (Y - 23) * 0.15, 0, 0.99), LATAO)
    tubo(c, [(444, 24), (444, 33)], 2.0, LATAO)
    c.r(elip(444, 34, 3.4, 3.4), np.clip(0.5 - (X - 444) * 0.1 - (Y - 34) * 0.1, 0, 0.99), LATAO)
    tubo(c, [(444, 34), (402, 30)], 1.8, LATAO)
    tubo(c, [(440, 31), (410, 28)], 1.0, FERRO)                       # mola/tirante
    for k in range(9):
        c.p(412 + k * 3, 28.6 + k * 0.33, "#6a6a76")
    tubo(c, [(444, 34), (466, 36)], 1.6, FERRO)                       # contrapeso
    c.r(elip(469, 36, 4.2, 4.2), np.clip(0.5 - (X - 469) * 0.1 - (Y - 36) * 0.11, 0, 0.99), FERRO)
    c.r(elip(400, 31, 3.2, 3.2), np.clip(0.5 - (X - 400) * 0.1 - (Y - 31) * 0.1, 0, 0.99), LATAO)
    tubo(c, [(400, 31), (fx, 46)], 1.7, LATAO)
    # Cúpula (meia elipse) com sombreamento esférico.
    cy_d = fy - 2
    nx, ny = (X - fx) / rx, (Y - cy_d) / 31
    dom = (nx ** 2 + ny ** 2 <= 1) & (Y < cy_d)
    nz = np.sqrt(np.clip(1 - nx ** 2 - ny ** 2, 0, 1))
    lamb = np.clip(-0.45 * nx - 0.55 * ny + 0.6 * nz, 0, 1)
    td = 0.12 + 0.75 * lamb ** 1.2
    c.r(dom, np.clip(td, 0, 0.99), LATAO)
    # Gomos, rebites e aletas.
    ang = np.arctan2(ny, nx)
    gomo = (np.abs(((ang + math.pi) % (math.pi / 6)) - math.pi / 12) < 0.022) & dom & (ny < -0.15)
    c.m(gomo, "#3a2408", 0.6)
    for k in range(13):
        a = math.pi + k * math.pi / 12
        for rr in (0.55, 0.85):
            rebite(c, fx + math.cos(a) * rx * rr, cy_d + math.sin(a) * 31 * rr, LATAO)
    for k in range(-3, 4):
        al = rect(fx + k * 6 - 1.5, cy_d - 24, fx + k * 6 + 1.5, cy_d - 19 + abs(k) * 0.8)
        c.m(al & dom, "#120a02", 0.85)
        c.m(al & dom & (Y == cy_d - 24), "#f2d080", 0.6)
    c.r(elip(fx, cy_d - 31, 5, 2.2), np.clip(0.6 - (X - fx) * 0.06, 0, 0.99), LATAO)  # capitel
    # Aro grosso de ferro com faixa de latão polido.
    aro = elip(fx, fy, rx + 2, ry + 2.2) & ~elip(fx, fy + 0.5, rx - 2, ry - 1.5) & (Y >= cy_d - 3)
    c.r(aro, np.clip(0.4 - 0.25 * (X - fx) / rx + 0.15 * (Y < fy), 0, 0.99), FERRO)
    faixa = (np.abs(Y - (cy_d - 1)) < 1.2) & (np.abs(X - fx) < rx + 1.5)
    c.r(faixa, np.clip(0.7 - 0.45 * (X - fx) / rx, 0, 0.99), LATAO)
    for k in range(-6, 7):
        rebite(c, fx + k * 7, cy_d - 1, LATAO)
    # Face de baixo: refletor escuro (albedo) e as lentes (emissivas).
    face = elip(fx, fy + 0.5, rx - 2, ry - 1.5)
    c.r(face, np.clip(0.25 + 0.15 * np.cos(np.hypot((X - fx) / rx, (Y - fy) / ry) * 9), 0, 0.99), INOX)
    lentes = [(fx, fy + 0.5, 8.5, 3.2)]
    for k in range(8):
        a = k * math.pi / 4 + math.pi / 8
        lentes.append((fx + math.cos(a) * 30, fy + 0.5 + math.sin(a) * 6.6, 5.4, 2.0))
    for (lx, ly, lrx, lry) in lentes:
        c.m(elip(lx, ly, lrx + 1, lry + 0.8), "#1a1a20")
        le = elip(lx, ly, lrx, lry)
        dd = np.hypot((X - lx) / lrx, (Y - ly) / lry)
        e.m(le, misturar("#9ad8ff", "#ffffff", 0.6))
        e.m(le & (dd < 0.7), "#f4fbff")
        e.m(le & (dd < 0.35), "#ffffff")
        e.m(le & (np.abs(X - lx + lrx * 0.35) < 0.6), "#d0eaff", 0.8)  # facetas do cristal
    # Manopla central (de latão), descendo da lente do meio.
    tubo(c, [(fx, fy + 1), (fx, fy + 9)], 1.4, LATAO)
    c.r(elip(fx, fy + 10, 2.4, 1.6), np.clip(0.55 - (X - fx) * 0.15, 0, 0.99), LATAO)
    return c, e


# ─────────────────────────────── Arco de radioscopia ───────────────────────────────
def arco_c() -> tuple[Camada, Camada, Camada]:
    """Arco em C de latão com trilho de madeira, intensificador no alto, ampola de vidro embaixo, braço e coluna de
    madeira com cintas, carro com rodas e, no alto da coluna, a caixa da tela acesa com o fêmur e a placa.
    Devolve (albedo de trás, albedo da frente, emissivo)."""
    tras, c, e = Camada(), Camada(), Camada()
    ax, ay, R = ARCO
    nf = ruido(81, 2)
    # Cabos trançados descendo da caixa até o carro (atrás).
    for k, dx in enumerate((0, 4)):
        pts = [(600 + dx, 168)]
        for t in np.linspace(0, 1, 14)[1:]:
            pts.append((600 + dx - 34 * t + 8 * math.sin(t * 3), 168 + 120 * t + 14 * math.sin(t * math.pi)))
        tubo(tras, pts, 1.1, rampa(["#0c0a08", "#1e1812", "#3a2e22", "#56463a"]))
    # Carro: caixa de madeira com almofadas, cantoneiras de latão e rodas.
    carro = rect(556, 296, 626, 318)
    veio = ruido(82, 12, 1)
    c.r(carro, np.clip(0.45 + 0.15 * (veio - 0.5) + 0.25 * (Y < 298) - 0.2 * (Y > 315), 0, 0.99), CARVALHO)
    for x0 in (560, 592):
        alm = rect(x0, 301, x0 + 28, 313)
        c.r(alm, np.clip(0.35 + 0.25 * (Y == 301) + 0.2 * (X == x0) - 0.2 * (Y == 312), 0, 0.99), CARVALHO)
    for (qx, qy) in ((556, 296), (622, 296), (556, 314), (622, 314)):
        c.r(rect(qx, qy, qx + 4, qy + 4), 0.6, LATAO)
        rebite(c, qx + 1, qy + 1, LATAO)
    for xr in (566, 616):
        c.r(elip(xr, 322, 5.5, 5.5), np.clip(0.4 - (X - xr) * 0.07 - (Y - 322) * 0.07, 0, 0.99), LATAO)
        c.m(elip(xr, 322, 3.8, 3.8), "#2a1a06", 0.5)
        for k in range(6):
            a = k * math.pi / 3
            c.m(traco([(xr, 322), (xr + math.cos(a) * 4, 322 + math.sin(a) * 4)]), "#a07226")
        c.r(elip(xr, 322, 1.3, 1.3), 0.8, LATAO)
    # Coluna de madeira com cintas de latão.
    col = rect(584, 150, 600, 296)
    cx = (X - 592) / 8
    c.r(col, np.clip(0.48 - 0.38 * cx - 0.12 * cx ** 4 + 0.15 * (veio - 0.5), 0, 0.99), CARVALHO)
    for yc in (176, 214, 252, 286):
        c.r(rect(582, yc, 602, yc + 3), np.clip(0.62 - 0.4 * (X - 592) / 10 + 0.2 * (Y == yc), 0, 0.99), LATAO)
    # Braço horizontal e a braçadeira que segura o arco.
    tubo(c, [(560, 222), (586, 222)], 3.0, LATAO)
    # O arco em C: aba de latão por fora, trilho de madeira por dentro, rebites.
    angs = np.linspace(-1.75, 1.75, 60)
    pts = [(ax + math.cos(a) * R, ay + math.sin(a) * R) for a in angs]
    tubo(c, pts, 5.2, LATAO, luz=(-0.5, -0.85))
    pin = [(ax + math.cos(a) * (R - 3.5), ay + math.sin(a) * (R - 3.5)) for a in angs]
    tubo(c, pin, 1.6, CARVALHO, base=-0.05)
    for a in np.linspace(-1.65, 1.65, 17):
        rebite(c, ax + math.cos(a) * (R + 2.5), ay + math.sin(a) * (R + 2.5), LATAO)
    # Braçadeira que prende o arco ao braço (por cima do arco).
    c.r(rect(554, 213, 568, 231), np.clip(0.5 - (X - 561) * 0.05 + 0.2 * (Y == 213), 0, 0.99), FERRO)
    for (qx, qy) in ((556, 215), (565, 215), (556, 228), (565, 228)):
        rebite(c, qx, qy, FERRO)
    tubo(c, [(568, 224), (575, 224), (575, 232)], 0.8, LATAO)       # alavanca da trava
    c.r(elip(575, 234, 1.8, 1.8), 0.7, CARVALHO)
    # Intensificador (tambor) no alto do arco, sobre a cabeceira.
    tx, ty = ax + math.cos(-1.75) * R, ay + math.sin(-1.75) * R
    tam = rect(tx - 16, ty - 4, tx + 16, ty + 16)
    cxx = (X - tx) / 16
    c.r(tam, np.clip(0.5 - 0.4 * cxx - 0.12 * cxx ** 4, 0, 0.99), LATAO)
    for yy in (ty - 4, ty + 6):
        c.r(rect(tx - 17, yy, tx + 17, yy + 2), np.clip(0.4 - 0.35 * cxx + 0.25 * (Y == yy), 0, 0.99), FERRO)
    c.r(elip(tx, ty + 16, 16, 3.4), np.clip(0.3 - (X - tx) * 0.01, 0, 0.99), FERRO)
    c.m(elip(tx, ty + 16, 12, 2.2), "#0a1016")
    e.m(elip(tx, ty + 16.3, 11, 1.8) & ~elip(tx, ty + 16.3, 9, 1.2), "#2a6a60", 0.6)  # o vidro de baixo reflete a tela
    for k in range(-2, 3):
        rebite(c, tx + k * 6, ty + 2, LATAO)
    c.r(rect(tx - 6, ty + 9, tx + 6, ty + 12), 0.65, LATAO)  # placa de identificação
    for k in range(-5, 5, 2):
        c.p(tx + k, ty + 10.5, "#4e320e")
    # Ampola de raios embaixo: carcaça cilíndrica de latão com janela de vidro (brilho verde fraco) e aletas.
    bx, by = AMPOLA
    car = rect(bx - 15, by - 7, bx + 15, by + 8)
    cyy = (Y - by) / 8
    c.r(car, np.clip(0.55 - 0.45 * cyy - 0.1 * cyy ** 4, 0, 0.99), LATAO)
    for xa in (bx - 15, bx + 12):
        c.r(rect(xa, by - 8, xa + 3, by + 9), np.clip(0.45 - 0.4 * cyy + 0.2 * (X == xa), 0, 0.99), FERRO)
    for xa in range(int(bx - 10), int(bx + 11), 3):
        c.m(rect(xa, by - 7, xa + 1, by - 3), "#3a2408", 0.7)
    jan = elip(bx, by + 2, 6, 3.6)
    c.m(elip(bx, by + 2, 7.2, 4.6), "#2a1a06")
    c.r(jan, np.clip(0.3 + 0.1 * np.cos((X - bx) * 0.6), 0, 0.99), VIDRO_GARRAFA)
    e.m(elip(bx, by + 2, 3.6, 2.2), "#3aa078", 0.45)
    e.m(elip(bx - 1.5, by + 1.2, 1.0, 0.6), "#c0f0d8", 0.6)
    for (qx, qy) in ((bx - 9, by + 5), (bx + 8, by + 5), (bx - 9, by - 2), (bx + 8, by - 2)):
        rebite(c, qx, qy, LATAO)
    # Caixa da tela no alto da coluna: moldura entalhada, cantoneiras e botões.
    x0, y0, x1, y1 = TELA
    cx0, cy0, cx1, cy1 = x0 - 9, y0 - 9, x1 + 9, y1 + 14
    caixa = rect(cx0, cy0, cx1, cy1)
    c.r(caixa, np.clip(0.46 + 0.15 * (veio - 0.5) + 0.25 * (Y < cy0 + 2) - 0.25 * (X > cx1 - 3), 0, 0.99), CARVALHO)
    mold = rect(x0 - 3, y0 - 3, x1 + 3, y1 + 3) & ~rect(x0, y0, x1, y1)
    c.r(mold, np.clip(0.6 - 0.35 * (Y > y1) - 0.3 * (X > x1) + 0.25 * (Y < y0 - 1), 0, 0.99), LATAO)
    c.r(rect(cx0 - 2, cy0 - 4, cx1 + 2, cy0), np.clip(0.55 + 0.3 * (Y == cy0 - 4), 0, 0.99), CARVALHO)  # cornija
    for k in range(int(cx0), int(cx1), 6):
        c.r(rect(k, cy0 - 1, k + 3, cy0), 0.2, CARVALHO)
    for (qx, qy) in ((cx0, cy0), (cx1 - 4, cy0), (cx0, cy1 - 4), (cx1 - 4, cy1 - 4)):
        c.r(rect(qx, qy, qx + 4, qy + 4), 0.62, LATAO)
    for k, xb in enumerate((x0 + 4, x0 + 14, x0 + 24)):
        c.r(elip(xb, y1 + 8, 2.6, 2.6), np.clip(0.55 - (X - xb) * 0.15 - (Y - y1 - 8) * 0.15, 0, 0.99), LATAO)
        c.m(traco([(xb, y1 + 8), (xb + 1.5, y1 + 6.5)]), "#2a1a06")
    c.m(elip(x1 - 4, y1 + 8, 1.6, 1.6), "#3a0808")
    e.m(elip(x1 - 4, y1 + 8, 1.1, 1.1), "#ff5a3a")  # luz de "ligado"
    c.m(rect(x0, y0, x1, y1), "#000000")
    # A imagem: fêmur distal com fratura oblíqua da diáfise fixada por placa lateral e seis parafusos (fósforo verde).
    tela = rect(x0, y0, x1, y1)
    u = X - x0
    v = Y - y0
    eixo = 24 + (v - 17) * 0.12
    meia = 4.4 + np.clip((v - 21) / 11, 0, 1) ** 1.5 * 9          # a diáfise alarga nos côndilos
    dist = np.abs(u - eixo)
    fundo = 0.13 + 0.08 * np.exp(-((u - 27) ** 2 + (v - 17) ** 2) / 260)
    partes = dist < 13 + 2 * np.sin(v * 0.2)                         # a sombra das partes moles da coxa
    osso = dist < meia
    cort = osso & (dist > meia - 1.7) & (v < 26)
    val = fundo + 0.08 * partes + 0.24 * osso + 0.34 * cort
    val = np.where(osso & (v > 30) & (np.abs(u - eixo) < 1.2), fundo + 0.18, val)   # fossa intercondilar
    frat = np.abs((v - 13) - (u - eixo) * 0.7) < 0.8
    val = np.where(osso & frat, fundo + 0.05, val)
    placa = (np.abs(u - (eixo + meia + 1.4)) < 1.3) & (v > 2) & (v < 30)
    val = np.where(placa, 0.97, val)
    for k in range(6):
        vy = 4 + k * 4.6
        par = (np.abs(v - vy) < 0.55) & (u > eixo - meia + 0.5) & (u < eixo + meia + 2)
        val = np.where(par, 0.7, val)
        val = np.where((np.abs(v - vy) < 1.1) & (np.abs(u - (eixo + meia + 2.6)) < 1.1), 0.9, val)  # cabeça
    val = val * (1 - 0.16 * ((v % 2) < 1)) + 0.05 * (nf - 0.5)
    fos = rampa(["#04140e", "#0a2a20", "#14463a", "#26705a", "#4aa884", "#90e0b8", "#e0fff0"])
    idx = np.clip((val * 7).astype(int), 0, 6)
    e.c[tela, :3] = fos[idx][tela]
    e.c[tela, 3] = 1
    e.m(tela & (np.hypot(u - 6, v - 5) < 4), "#ffffff", 0.08)  # reflexo do vidro curvo
    c.contornar("#070504", 0.55)
    return tras, c, e


# ─────────────────────────────── Mesa de instrumentos ───────────────────────────────
def mesa_instrumentos() -> tuple[Camada, np.ndarray]:
    """Mesa auxiliar de ferro com prateleira de baixo e bandeja de inox: furadeira manual de manivela sobre uma
    compressa, martelo, osteótomo, dois afastadores de Hohmann, a placa e a fileira de parafusos por tamanho.
    Devolve (camada, máscara de brilho especular)."""
    c = Camada()
    brilho = np.zeros((H, W), np.float32)
    yb, yf = 297, 341
    # Pernas e a prateleira de baixo com uma bacia.
    for (xa, xb_) in ((296, 293), (478, 481)):
        tubo(c, [(xa, yf + 4), (xb_, 362)], 1.8, FERRO)
    c.r(poly([(292, 352), (484, 352), (488, 357), (288, 357)]), np.clip(0.4 + 0.25 * (Y < 353), 0, 0.99), FERRO)
    c.r(elip(440, 351, 18, 3.8) & (Y < 352.5), np.clip(0.6 - (X - 440) * 0.02, 0, 0.99), INOX)
    c.m(elip(440, 350.4, 15, 2.4), "#1a1e24")
    # Tampo: moldura de ferro com friso de latão.
    tampo = poly([(296, yb), (476, yb), (486, yf), (286, yf)])
    c.r(tampo, 0.42, FERRO)
    c.r(rect(284, yf, 488, yf + 6), np.clip(0.42 + 0.3 * (Y == yf) - 0.07 * (Y - yf), 0, 0.99), FERRO)
    c.r(rect(284, yf + 1, 488, yf + 2), np.clip(0.7 - 0.3 * (X - 386) / 100, 0, 0.99), LATAO)
    for xr in range(292, 486, 14):
        rebite(c, xr, yf + 3.5, FERRO)
    # Bandeja de inox: fundo escovado liso (para os instrumentos aparecerem) e a borda dobrada.
    band = poly([(299, yb + 2), (473, yb + 2), (482, yf - 2), (290, yf - 2)])
    esc = ruido(92, 14, 0.8)
    tb = 0.36 + 0.06 * (esc - 0.5) + 0.1 * np.clip((Y - yb) / (yf - yb), 0, 1)
    c.r(band, np.clip(tb, 0, 0.99), INOX, pont=0.5)
    dentro = poly([(302, yb + 5), (470, yb + 5), (478, yf - 5), (294, yf - 5)])
    borda = band & ~dentro
    c.r(borda, np.where(Y < yb + 5, 0.2, np.where(Y > yf - 5, 0.82, 0.55)), INOX)
    brilho += (borda & (Y == yf - 4)).astype(np.float32) * 0.6

    def sombra(m: np.ndarray, dx=1, dy=2, k=0.6) -> None:  # sombra curta no inox (o foco vem de cima e de trás)
        s = (np.roll(np.roll(m, dy, 0), dx, 1) | np.roll(np.roll(m, dy - 1, 0), dx, 1)) & ~m & band
        c.escurecer(s, k, "#05070a")

    # Compressa verde dobrada, com a barra costurada e as dobras.
    comp = poly([(298, 304), (350, 302), (354, 337), (295, 338)])
    dob = np.sin(Y * 0.9 + X * 0.15)
    c.r(comp, np.clip(0.52 + 0.14 * dob + 0.03 * ((X + Y) % 2), 0, 0.99), CAMPO)
    c.m(comp & (np.abs(Y - 320 + (X - 300) * 0.04) < 0.6), "#0b2e25")
    c.m(comp & (np.abs(X - 350 + (Y - 302) * 0.11) < 0.7), "#45a084", 0.6)
    sombra(comp, 1, 1, 0.45)
    # Furadeira manual de manivela: broca, mandril, corpo, roda dentada, manivela, cabo lateral e cabo de cima.
    m_ = tubo(c, [(300, 337), (310, 330)], 0.8, INOX, base=0.1)
    m_ |= tubo(c, [(309, 331), (316, 326)], 2.6, LATAO)
    for k in range(3):
        c.m(traco([(310 + k * 2, 332 - k * 1.4), (312 + k * 2, 329 - k * 1.4)]), "#4e320e")
    m_ |= tubo(c, [(316, 326), (346, 305)], 1.7, INOX)
    m_ |= tubo(c, [(344, 306.5), (354, 299)], 3.0, CARVALHO, r1=2.6)
    m_ |= tubo(c, [(327, 318), (336, 327)], 1.2, INOX)
    m_ |= tubo(c, [(336, 327), (341, 331)], 2.3, CARVALHO)
    rcx, rcy = 330, 312
    roda = elip(rcx, rcy, 9, 8) & ~elip(rcx, rcy, 6.6, 5.8)
    c.r(roda, np.clip(0.55 - 0.3 * (X - rcx) / 9 - 0.25 * (Y - rcy) / 8, 0, 0.99), LATAO)
    dentes = (elip(rcx, rcy, 10.2, 9.1) & ~elip(rcx, rcy, 9, 8)) & ((np.floor(np.arctan2(Y - rcy, X - rcx) * 6) % 2) == 0)
    c.r(dentes, np.clip(0.6 - 0.3 * (X - rcx) / 9, 0, 0.99), LATAO)
    for k in range(4):
        a = k * math.pi / 2 + 0.4
        c.m(traco([(rcx, rcy), (rcx + math.cos(a) * 6.6, rcy + math.sin(a) * 5.8)]), "#a07226")
    c.r(elip(rcx, rcy, 1.8, 1.6), 0.8, LATAO)
    m_ |= roda | dentes
    m_ |= tubo(c, [(rcx, rcy), (rcx + 7, rcy - 5)], 1.0, INOX)
    m_ |= tubo(c, [(rcx + 7, rcy - 5), (rcx + 8, rcy - 10)], 1.9, CARVALHO)
    sombra(m_, 2, 2)
    # Martelo ortopédico: cabo de madeira com anéis e cabeça cilíndrica de aço com as duas faces.
    m_ = tubo(c, [(360, 337), (382, 318)], 2.1, CARVALHO, r1=1.7)
    for t in (0.12, 0.22, 0.32):
        c.m(traco([(360 + 22 * t - 1.4, 337 - 19 * t - 1.4), (360 + 22 * t + 1.4, 337 - 19 * t + 1.4)]), "#2e2014")
    ux, uy = 0.64, 0.77
    hx, hy = 385, 315
    cab = tubo(c, [(hx - ux * 8, hy - uy * 8), (hx + ux * 8, hy + uy * 8)], 4.4, INOX)
    c.r(elip(hx - ux * 8, hy - uy * 8, 3.2, 2.6), 0.9, INOX)
    c.r(elip(hx + ux * 8, hy + uy * 8, 3.2, 2.6), 0.35, INOX)
    c.m(traco([(hx - ux * 4 - uy * 4, hy - uy * 4 + ux * 4), (hx - ux * 4 + uy * 4, hy - uy * 4 - ux * 4)]), "#3e444e")
    c.m(traco([(hx + ux * 4 - uy * 4, hy + uy * 4 + ux * 4), (hx + ux * 4 + uy * 4, hy + uy * 4 - ux * 4)]), "#3e444e")
    m_ |= cab
    sombra(m_, 2, 2)
    brilho += (cab & (c.c[:, :, 1] > 0.78)).astype(np.float32)
    # Osteótomo: cabo serrilhado, haste e lâmina larga chanfrada.
    m_ = tubo(c, [(398, 338), (410, 326)], 2.4, INOX)
    for k in range(6):
        t = k / 5
        c.m(traco([(398 + 12 * t - 1.5, 338 - 12 * t - 1.5), (398 + 12 * t + 1.5, 338 - 12 * t + 1.5)]), "#3e444e")
    c.r(elip(410.5, 325.5, 3, 3), 0.75, INOX)
    m_ |= tubo(c, [(411, 325), (424, 312)], 1.3, INOX, base=0.05)
    lam = poly([(422, 312), (430, 302), (433, 305), (425, 315)])
    c.r(lam, np.clip(0.55 + 0.3 * ((X - 422) + (312 - Y)) / 12, 0, 0.99), INOX)
    c.m(lam & (np.abs((X - 430) + (Y - 302) - 1.5) < 1.2), "#e8eef4")
    m_ |= lam
    sombra(m_, 2, 2)
    brilho += (lam & (np.abs((X - 430) + (Y - 302) - 1.5) < 1.2)).astype(np.float32) * 1.3
    # Afastadores de Hohmann: lâmina larga côncava com a ponta curva em gancho, haste e cabo largo vazado.
    for k, yy in enumerate((304, 313)):
        xh = 438 + k * 2
        m_ = tubo(c, [(xh + 1, yy), (xh + 15, yy)], 3.4, INOX, r1=2.2)
        c.m(rect(xh + 2, yy - 0.5, xh + 13, yy + 0.5), "#5c646f", 0.6)       # a concavidade
        m_ |= tubo(c, [(xh + 1, yy), (xh - 2, yy + 2), (xh - 3.5, yy + 5)], 1.7, INOX)
        m_ |= tubo(c, [(xh + 15, yy), (xh + 25, yy)], 1.3, INOX)
        m_ |= tubo(c, [(xh + 25, yy), (xh + 40, yy)], 2.8, INOX)
        c.m(elip(xh + 33, yy, 4.6, 1.0), "#14161c")
        sombra(m_, 2, 2)
        brilho += (m_ & (Y == yy - 3) & (X > xh + 3) & (X < xh + 13)).astype(np.float32)
    # Placa de compressão com sete furos ovais escareados.
    pl = rect(437, 320, 477, 326) | elip(437, 323, 2.8, 3) | elip(477, 323, 2.8, 3)
    c.r(pl, np.clip(0.66 + 0.3 * (Y == 320) - 0.35 * (Y == 325), 0, 0.99), INOX)
    for k in range(7):
        hx_ = 439 + k * 6
        c.m(elip(hx_, 323, 2.2, 1.6), "#5c646f")
        c.m(elip(hx_ + 0.3, 323.3, 1.4, 0.9), "#0e1014")
    sombra(pl, 2, 2)
    brilho += (pl & (Y == 320)).astype(np.float32)
    # Parafusos em fila, do menor ao maior: cabeça clara com a fenda e a rosca.
    for k in range(7):
        sx = 437 + k * 6
        comp_ = 4 + k * 0.5
        cab_ = rect(sx, 329, sx + 4, 331)
        hst = rect(sx + 1, 331, sx + 3, 331 + comp_)
        c.r(cab_, np.where(Y == 329, 0.95, 0.6), INOX)
        c.r(hst, np.where(X == sx + 1, 0.7, 0.45), INOX)
        for yy in range(332, int(331 + comp_), 2):
            c.p(sx + 1, yy, "#262a32")
        c.p(sx + 2, 331 + comp_, "#848d99")
        c.p(sx + 1.5, 329.5, "#14161c")
        sombra(cab_ | hst, 1, 1, 0.5)
        brilho[329, sx + 1] = 1.2
    c.contornar("#040508", 0.55)
    return c, brilho


# ─────────────────────────────── Primeiro plano ───────────────────────────────
def primeiro_plano() -> Camada:
    """Coisas bem perto da câmera (desfocadas): o suporte de ferro de soro/candelabro à esquerda e a beira de um
    banquinho de madeira no canto de baixo."""
    c = Camada()
    tubo(c, [(14, 360), (18, 120)], 3.0, FERRO)
    tubo(c, [(4, 128), (34, 112)], 2.0, FERRO)
    c.r(elip(34, 112, 4, 4), 0.4, LATAO)
    c.r(poly([(0, 330), (70, 324), (78, 360), (0, 360)]), np.clip(0.4 + 0.2 * (Y < 328), 0, 0.99), MADEIRA)
    c.r(poly([(600, 352), (640, 346), (640, 360), (596, 360)]), 0.3, MADEIRA)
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


def cone_foco() -> np.ndarray:
    """Intensidade do cone do foco (0..1) na tela grande: sai da face de baixo e abre até o tampo."""
    fx, fy = FOCO
    t = np.clip((YA - (fy + 4)) / (MESA_FRENTE + 2 - fy - 4), 0, 1)
    meia = FOCO_R[0] * 0.92 + t * 50
    dx = np.abs(XA - fx) / meia
    dentro = np.clip(1 - dx ** 2, 0, 1) ** 1.3
    vert = (YA > fy + 3) * np.clip((MESA_FRENTE + 3 - YA) / 3, 0, 1)
    return dentro * vert * (1 - 0.35 * t)


def montar() -> Image.Image:
    P = PERIODO
    cfg = {
        "manha": dict(amb="#a8b2c4", k_amb=0.6, sol="#fff0d8", k_sol=1.0, k_foco=0.85, k_lamp=0.0, k_tela=0.9,
                      quente="#fff2dc", fria="#1e3256", estica=0.75),
        "tarde": dict(amb="#94707a", k_amb=0.42, sol="#ffa05a", k_sol=1.0, k_foco=0.95, k_lamp=0.55, k_tela=0.85,
                      quente="#ffcf90", fria="#2a1a3a", estica=1.9),
        "noite": dict(amb="#3a4a76", k_amb=0.4, sol="#7a9ae8", k_sol=0.75, k_foco=1.15, k_lamp=1.0, k_tela=1.0,
                      quente="#ffd8a0", fria="#0a1630", estica=1.1),
    }[P]

    c_parede = parede()
    c_jan, e_jan = janela()
    c_pia = pia()
    c_av = aventais()
    c_prat = prateleira()
    c_lamp, e_lamp = lamparinas()
    c_painel = painel()
    c_degrau = degrau()
    c_chao = chao()
    c_mesa = mesa_cirurgica()
    c_foco, e_foco = foco()
    c_arco_t, c_arco, e_arco = arco_c()
    c_inst, brilho_inst = mesa_instrumentos()
    c_frente = primeiro_plano()

    # Albedo, de trás para a frente, com a profundidade de campo de cada plano.
    img = np.zeros((H * ESC, W * ESC, 3), dtype=np.float32)
    for cam, r in ((c_parede, 1.2), (c_jan, 1.2), (c_pia, 1.0), (c_av, 1.0), (c_prat, 0.9), (c_painel, 0.9), (c_lamp, 0.8)):
        img = sobre(img, desfocar_rgba(ampliar(cam.c), r))
    frente_alfa = np.zeros(img.shape[:2], np.float32)
    img = sobre(img, desfocar_rgba(ampliar(c_chao.c), 0.4))
    # Sombra de contato no piso: sob a mesa, sob o carro do arco, sob a mesa de instrumentos e sob a pia.
    ao = Camada()
    ao.m(elip(396, 302, 96, 12), "#000000", 0.75)
    ao.m(elip(396, 272, 104, 8), "#000000", 0.5)
    ao.m(elip(592, 326, 44, 7), "#000000", 0.7)
    ao.m(elip(386, 360, 104, 6), "#000000", 0.6)
    ao.m(elip(524, 338, 30, 4), "#000000", 0.65)
    ao.m(elip(90, 212, 70, 5), "#000000", 0.55)
    ao.m(elip(70, 212, 12, 3), "#000000", 0.5)
    img = img * (1 - desfocar_rgba(ampliar(ao.c), 9)[:, :, 3:4])
    for cam, r in ((c_arco_t, 0.3), (c_mesa, 0), (c_arco, 0), (c_degrau, 0), (c_foco, 0.2), (c_inst, 0)):
        a = desfocar_rgba(ampliar(cam.c), r)
        img = sobre(img, a)
        frente_alfa = np.maximum(frente_alfa, a[:, :, 3])
    eh_fundo = 1 - np.clip(frente_alfa, 0, 1)

    # ── Luz: ambiente (multiplica) + foco, lamparinas, janela e tela (somam).
    amb = hexa(cfg["amb"]) * cfg["k_amb"]
    luz = np.zeros_like(img) + amb
    k_f = cfg["k_foco"]
    frio = hexa("#eef5ff")
    cone = cone_foco()
    # Onde o cone toca: o tampo e o campo de cima (forte), a queda do campo, e a claridade que rebate na sala.
    poca = luz_pontual(FOCO[0], MESA_TOPO + 7, 92, 0.22)
    luz += (poca * 1.55)[:, :, None] * frio * k_f
    luz += (luz_pontual(FOCO[0], 252, 110, 0.28) * 1.0)[:, :, None] * frio * k_f
    luz += (luz_pontual(FOCO[0], 240, 240, 0.6) * 0.42)[:, :, None] * hexa("#c8dcf0") * k_f
    luz += (luz_pontual(FOCO[0] + 10, 322, 120, 0.35) * 0.85)[:, :, None] * frio * k_f   # a bandeja
    luz += (luz_pontual(FOCO[0], 300, 120, 0.25) * 0.45)[:, :, None] * frio * k_f * eh_fundo[:, :, None]  # piso
    luz += (cone * 0.5)[:, :, None] * frio * k_f
    # A cúpula recebe a luz de baixo para cima só na borda (o aro brilha com o rebote do campo).
    luz += (luz_pontual(FOCO[0], FOCO[1] + 2, 56, 0.25) * 0.5)[:, :, None] * hexa("#c0dcff") * k_f
    luz += (luz_pontual(FOCO[0] - 12, 52, 52, 0.7) * 0.45)[:, :, None] * hexa("#d8c8b0")   # a cúpula pega o rebote
    # Lamparinas.
    for i, (lx, ly) in enumerate(LAMPS):
        luz += (luz_de_chama(lx, ly, 88, 0.95, i + 3) * 1.0)[:, :, None] * hexa("#ff9440") * cfg["k_lamp"]
        luz += (luz_pontual(lx, ly, 16, 1.0) * 0.8)[:, :, None] * hexa("#ffd890") * cfg["k_lamp"]
    # Tela da radioscopia (verde-água) e a ampola.
    tx, ty = (TELA[0] + TELA[2]) / 2, (TELA[1] + TELA[3]) / 2
    luz += (luz_pontual(tx, ty + 8, 58, 1.1) * 0.55)[:, :, None] * hexa("#5ae0b0") * cfg["k_tela"]
    luz += (luz_pontual(AMPOLA[0], AMPOLA[1], 26, 0.8) * 0.35)[:, :, None] * hexa("#7af0b0")
    # Janela: claridade em volta, feixe até o piso e a mancha com a sombra das barras.
    jx0, jy0, jx1, jy1 = JANELA
    jc = ((jx0 + jx1) / 2, (jy0 + jy1) / 2)
    sol = hexa(cfg["sol"])
    luz += (luz_pontual(jc[0], jc[1] + 10, 60, 1.2) * 0.45)[:, :, None] * sol * cfg["k_sol"]
    if P != "noite":
        luz += (luz_pontual(260, 200, 280, 0.7) * (0.3 if P == "manha" else 0.18))[:, :, None] * sol
    mancha = Camada()
    est = cfg["estica"]
    for y in range(CHAO_Y + 4, H):
        t = (y - CHAO_Y - 4) / 60
        if t > 1:
            break
        a = jx0 + 10 + t * 70 * est
        larg = (jx1 - jx0) * (0.9 + t * 0.5)
        mancha.m(rect(a, y, a + larg, y + 1) & ~(np.abs(X - (a + larg / 2)) < 1.4) & ~(np.abs(t - 0.55) < 0.05),
                 "#ffffff", 0.9 * (1 - t * 0.5))
    mancha_l = desfocar_rgba(ampliar(mancha.c), 2.5)[:, :, 3] * eh_fundo
    luz += mancha_l[:, :, None] * sol * {"manha": 1.0, "tarde": 1.25, "noite": 0.55}[P]
    img = img * luz

    # ── Emissivos: vidro da janela, lentes do foco, tela, chamas e ampola.
    janela_e = desfocar_rgba(ampliar(e_jan.c), 1.2)
    img = sobre(img, janela_e * np.array([1, 1, 1, 0.95], np.float32))
    for ecam, r, ganho in ((e_foco, 0.3, 1.05), (e_arco, 0, 0.78 * cfg["k_tela"]), (e_lamp, 0.4, 1.0)):
        em = desfocar_rgba(ampliar(ecam.c), r)
        img = img * (1 - em[:, :, 3:4]) + em[:, :, :3] * em[:, :, 3:4] * ganho
        halo = em[:, :, :3] * em[:, :, 3:4]
        kh = 0.55 * k_f if ecam is e_foco else 0.35 if ecam is e_arco else 1.0
        img += (desfocar(halo, 5) * 0.8 + desfocar(halo, 20) * 0.8) * ganho * kh
    for (lx, ly) in LAMPS:  # chama dançando
        img += (luz_pontual(lx, ly - 3, 4, 2.4) * 0.25)[:, :, None] * hexa("#ffc880") * cfg["k_lamp"]

    # Reflexos no piso encerado: a claridade do campo e as chamas das lamparinas.
    piso_m = ((YA > CHAO_Y + 2) * eh_fundo)[:, :, None]
    img += luz_pontual(FOCO[0], 276, 120, 0.16)[:, :, None] * hexa("#d8f0e8") * 0.1 * k_f * piso_m
    for (lx, ly) in LAMPS:
        st = np.exp(-((XA - lx) / 3) ** 2) * np.clip(1 - (YA - CHAO_Y - 2) / 26, 0, 1) * (YA > CHAO_Y + 2)
        img += desfocar(st[:, :, None], 3) * hexa("#ffb060") * 0.22 * cfg["k_lamp"] * piso_m
    # Brilhos especulares no inox dos instrumentos e nas bordas de latão.
    br = desfocar(ampliar(brilho_inst[:, :, None]), 0.8)
    img += br * hexa("#f4faff") * 0.55 * k_f

    # ── Cone volumétrico do foco com poeira suspensa (e o feixe da janela).
    vol = desfocar(cone[:, :, None], 6)
    img += vol * hexa("#c8e2ff") * 0.22 * k_f * (1.25 if P == "noite" else 1.0)
    t = np.clip((YA - jy1 + 20) / (CHAO_Y + 50 - jy1 + 20), 0, 1)
    centro = (jx0 + jx1) / 2 + t * 70 * est + 6
    feixe = np.exp(-((XA - centro) / (18 + t * 18)) ** 2 * 2) * (YA > jy0 + 10) * (1 - t * 0.6) * (YA < CHAO_Y + 70)
    img += desfocar(feixe[:, :, None], 8) * sol * {"manha": 0.3, "tarde": 0.34, "noite": 0.1}[P]
    g = np.random.default_rng(97)
    poeira = np.zeros(img.shape[:2], np.float32)
    calor = cone * 1.3 + feixe * 0.7
    for _ in range(5200):
        x, y = int(g.random() * W * ESC), int(g.random() * H * ESC)
        k = calor[y, x]
        if k > 0.06 and g.random() < k:
            tam = 1 if g.random() < 0.7 else 2
            poeira[y:y + tam, x:x + tam] += 0.4 + g.random() * 0.6
    poeira = desfocar(np.clip(poeira, 0, 1)[:, :, None], 0.6)
    img += poeira * hexa("#e8f4ff") * 0.5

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
    img *= 1 - 0.1 * calma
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
        nome = f"cirurgia-{p}"
        img.save(PASTA / f"{nome}.webp", quality=85, method=6)
        img.resize((960, 540), Image.LANCZOS).save(PASTA / f"{nome}-960.webp", quality=84, method=6)
        print(nome, (PASTA / f"{nome}.webp").stat().st_size // 1024, "KB,",
              (PASTA / f"{nome}-960.webp").stat().st_size // 1024, "KB (960)")


if __name__ == "__main__":
    main()
