#!/usr/bin/env python3
"""O pódio da arena, à noite: o cenário HD-2D do banner do Ranking na página inicial (09/12/2026).

Arte original, pintada por código (numpy + PIL), com a técnica de scripts/gerar_cena_arena.py (o Salão dos troféus) e
scripts/gerar_cena_tesouro.py: a cena é pintada em pixel art de 400 x 160, camada por camada, e montada em 3x com a
luz calculada por pixel (tochas, a taça de ouro que ilumina o pódio, o feixe da claraboia com poeira e confete),
bloom, mapeamento de tom, correção de cor (ouro nas luzes, azul-ardósia nas sombras), vinheta e grão.

O que tem na pintura: um salão de pedra com um nicho em arco e uma rosácea de vitral ao fundo; colunas com capitel,
fuste tijolo a tijolo e base; estandartes vermelhos com louros bordados e franja; tochas em suportes de ferro; piso de
lajes com tapete vermelho de galão dourado levando ao PÓDIO de três degraus em pedra lavrada (2.º à esquerda, 1.º no
meio e mais alto, 3.º à direita), cada degrau com o numeral num brasão de ouro, prata e bronze; sobre o 1.º, a grande
taça de ouro, que é a luz quente da cena. Musgo nas juntas, rachaduras e lascas.

Composição para a interface: os ~45% da esquerda (onde fica o texto do banner) são parede e coluna no escuro, em
baixo contraste, fundindo para quase #0d111b na borda; o pódio fica centrado em ~72% da largura, inteiro e com
folga, para caber nos cortes do celular (faixas 2:1 e 1.6:1 em torno de 72%). Os 10% de baixo não têm nada essencial.

Uso: python3 scripts/gerar_cena_banner_ranking.py
  -> public/pixel/inicio/banner-ranking.webp (1200 x 480) e banner-ranking-600.webp (600 x 240)
"""
from __future__ import annotations

import math
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image

PASTA = Path(__file__).resolve().parents[1] / "public" / "pixel" / "inicio"
W, H, ESC = 400, 160, 3

# Marcos da composição (em pixels da arte)
PX = 288                 # eixo do pódio e da taça (72% da largura)
CHAO = 104               # linha em que a parede encontra o piso
FUGA = (PX, 44)          # ponto de fuga do piso
PISO_K, PISO_F = 4.3, 210.0
TAPETE_U = 1.55
BASE_Y = 135             # pé da frente do degrau largo do pódio
NICHO = (PX, 52, 42)     # centro x, linha de nascença do arco, meia-largura
ROSA = (PX, 15, 10)      # rosácea: centro e raio
TACA_TOPO = 84           # tampo do 1.º lugar (onde a taça pousa)


# ─────────────────────────────── Pincéis básicos ───────────────────────────────
@lru_cache(maxsize=4096)
def _hexa(c: str) -> tuple[float, float, float]:
    c = c.lstrip("#")
    return tuple(int(c[i:i + 2], 16) / 255 for i in (0, 2, 4))


def hexa(c: str) -> np.ndarray:
    return np.array(_hexa(c), dtype=np.float32)


def misturar(a: str, b: str, t: float) -> np.ndarray:
    return hexa(a) * (1 - t) + hexa(b) * t


def h01(*k: int) -> float:
    """Hash determinístico 0..1 de inteiros (textura sem padrão visível)."""
    n = 0x9E3779B1
    for v in k:
        n = (n ^ (int(v) * 0x85EBCA6B)) & 0xFFFFFFFF
        n = ((n << 13) | (n >> 19)) & 0xFFFFFFFF
        n = (n * 5 + 0xE6546B64) & 0xFFFFFFFF
    n ^= n >> 16
    n = (n * 0x7FEB352D) & 0xFFFFFFFF
    n ^= n >> 15
    return (n % 100003) / 100003


class Camada:
    """Uma camada de pixel art RGBA (float 0..1) com pincéis simples."""

    def __init__(self) -> None:
        self.c = np.zeros((H, W, 4), dtype=np.float32)

    def p(self, x, y, cor, a: float = 1.0) -> None:
        x, y = int(round(x)), int(round(y))
        if 0 <= x < W and 0 <= y < H:
            rgb = hexa(cor) if isinstance(cor, str) else np.asarray(cor, dtype=np.float32)
            base = self.c[y, x]
            if a >= 1:
                base[:3] = rgb
                base[3] = 1
                return
            na = a + base[3] * (1 - a)
            if na > 0:
                base[:3] = (rgb * a + base[:3] * base[3] * (1 - a)) / na
            base[3] = na

    def ret(self, x0, y0, w, h, cor, a: float = 1.0) -> None:
        x0, y0, w, h = int(x0), int(y0), int(w), int(h)
        xa, xb, ya, yb = max(0, x0), min(W, x0 + w), max(0, y0), min(H, y0 + h)
        if xa >= xb or ya >= yb:
            return
        rgb = hexa(cor) if isinstance(cor, str) else np.asarray(cor, dtype=np.float32)
        if a >= 1:
            self.c[ya:yb, xa:xb, :3] = rgb
            self.c[ya:yb, xa:xb, 3] = 1
        else:
            for y in range(ya, yb):
                for x in range(xa, xb):
                    self.p(x, y, rgb, a)

    def linha(self, x0, y0, x1, y1, cor, a: float = 1.0) -> None:
        n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
        for i in range(n + 1):
            t = i / n
            self.p(round(x0 + (x1 - x0) * t), round(y0 + (y1 - y0) * t), cor, a)

    def disco(self, cx, cy, r, cores, luz=(-0.6, -0.8), a: float = 1.0) -> None:
        lx, ly = luz
        for y in range(int(cy - r) - 1, int(cy + r) + 2):
            for x in range(int(cx - r) - 1, int(cx + r) + 2):
                dx, dy = x + 0.5 - cx, y + 0.5 - cy
                if math.hypot(dx, dy) <= r:
                    k = (dx * lx + dy * ly) / max(r, 1)
                    self.p(x, y, cores[0] if k > 0.35 else cores[1] if k > -0.25 else cores[2], a)

    def bitmap(self, x0, y0, linhas, cores: dict, a: float = 1.0) -> None:
        for j, linha in enumerate(linhas):
            for i, ch in enumerate(linha):
                if ch in cores:
                    self.p(x0 + i, y0 + j, cores[ch], a)


def ruido(seed: int, escala: int, w: int = W, h: int = H) -> np.ndarray:
    g = np.random.default_rng(seed)
    pequeno = g.random((h // escala + 2, w // escala + 2)).astype(np.float32)
    img = Image.fromarray((pequeno * 255).astype(np.uint8)).resize((w + escala * 2, h + escala * 2), Image.BICUBIC)
    return np.asarray(img, dtype=np.float32)[:h, :w] / 255


def suave(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


N_FINO = ruido(11, 2)
N_MEDIO = ruido(12, 6)
N_GROSSO = ruido(13, 22)

# ─────────────────────────────── Paletas ───────────────────────────────
METAIS = {
    "ouro": ("#2a1606", "#5e3a0a", "#9c6614", "#d29c26", "#f4ca4c", "#ffe98e", "#fffbe6"),
    "prata": ("#161a22", "#3c4452", "#6c7686", "#9ea8b8", "#c8d2de", "#e8eef6", "#ffffff"),
    "bronze": ("#1e0e06", "#4a2410", "#7c421c", "#ac6632", "#d49050", "#f0bc86", "#fff0dc"),
}
# pedra da parede: azul-ardósia (7 tons, do rejunte ao reflexo)
PEDRA = ("#07090f", "#11151f", "#1a202d", "#232a3a", "#2e3648", "#3c4558", "#525d72")
# pedra lavrada do pódio: calcário quente (7 tons)
CALC = ("#1a140f", "#3a2f26", "#5c4c3e", "#7e6a56", "#a28a70", "#c4ab8a", "#e6d2b0")
MUSGO = ("#1a2a14", "#2a4220", "#3e5a2a", "#5a7a36")
FERRO = ("#0c0d10", "#1e2026", "#34363e", "#50525c", "#7a7c86")
PANO = ("#e05a48", "#b8302e", "#86201e", "#561214", "#2e0a0c")
MADEIRA = ("#1a100a", "#34200f", "#523418", "#74502a", "#9a703c")


def tom(pal, k: float):
    return pal[int(np.clip(round(k), 0, len(pal) - 1))]


# ─────────────────────────────── Metais ───────────────────────────────
def tom_metal(t: float, w: float) -> int:
    if w < 1.2:
        return 4 if t < 0 else 2
    for limite, k in ((-0.86, 2), (-0.64, 3), (-0.5, 4), (-0.3, 5), (-0.14, 4), (0.15, 3), (0.5, 2), (0.82, 1)):
        if t < limite:
            return k
    return 3


def corpo_metal(c: Camada, cx: float, ytop: int, larguras, metal: str, reflexo: bool = True, contorno: bool = True) -> None:
    pal = METAIS[metal]
    for i, w in enumerate(larguras):
        if w <= 0:
            continue
        y = ytop + i
        acima = larguras[i - 1] if i > 0 else 0
        incl = 1 if w > acima + 0.4 else (-1 if w < acima - 0.4 else 0)
        x0, x1 = int(math.floor(cx - w + 0.5)), int(math.floor(cx + w + 0.5))
        for x in range(x0, x1 + 1):
            t = (x + 0.5 - cx) / max(w + 0.5, 0.6)
            k = min(5, max(1, tom_metal(t, w) + incl))
            c.p(x, y, pal[k])
        if contorno and w >= 1.5:
            c.p(x0 - 1, y, pal[0], 0.85)
            c.p(x1 + 1, y, pal[0], 0.85)
        if reflexo and w >= 1.6 and i % 4 in (1, 2):
            c.p(int(cx - w * 0.44), y, pal[6])


def perfil(pontos, altura: int, escala: float):
    vs = [p[0] for p in pontos]
    ws = [p[1] for p in pontos]
    return [float(np.interp((i + 0.5) / altura, vs, ws)) * escala for i in range(altura)]


PERFIL_TACA = [(0, .46), (.04, .48), (.1, .45), (.28, .40), (.42, .31), (.52, .18), (.58, .09), (.63, .07),
               (.67, .13), (.71, .07), (.83, .08), (.9, .22), (1, .27)]


# ─────────────────────────────── Parede, nicho e rosácea ───────────────────────────────
def parede() -> tuple[Camada, np.ndarray]:
    """Parede de cantaria azul-ardósia: fiadas de blocos desencontrados, cada bloco com tom próprio, quina de luz em
    cima e à esquerda, sombra embaixo e à direita, textura, lascas, rachaduras e musgo; nicho em arco atrás do pódio
    com a rosácea de vitral. Devolve a camada e a máscara do vitral (o que emite luz fria)."""
    c = Camada()
    vitral = np.zeros((H, W), dtype=np.float32)
    nx, ny, nr = NICHO
    alt_f = 7
    relevo = ruido(14, 3)
    manchas = ruido(15, 12)
    for y in range(0, CHAO):
        fila = y // alt_f
        jy = y % alt_f
        gf = np.random.default_rng(1000 + fila)
        cortes = np.cumsum(gf.integers(14, 31, 40)) - int(gf.integers(0, 20))
        for x in range(W):
            bi = int(np.searchsorted(cortes, x, side="right"))
            ini = cortes[bi - 1] if bi > 0 else -20
            fim = cortes[bi]
            jx, jxf = x - ini, fim - 1 - x
            b = h01(fila, bi, 7)
            bump = (relevo[y, x] - relevo[max(0, y - 1), x]) * 9 + (relevo[y, x] - relevo[y, max(0, x - 1)]) * 5
            base = 2.4 + b * 2.0 + (N_MEDIO[y, x] - 0.5) * 1.2 + (N_FINO[y, x] - 0.5) * 0.8 + bump
            base -= suave(0.6, 0.85, manchas[y, x]) * 1.2 * (y / CHAO)   # manchas de umidade que escorrem
            # quina lascada em alguns blocos
            lasca = h01(fila, bi, 8) > 0.8 and jx + jy < 3
            if jy == 0 or jx == 0 or lasca:
                k = 0.3 if (N_FINO[y, x] > 0.3) else 1
            elif jy == 1 or jx == 1:
                k = base + 1.3
            elif jy == alt_f - 1 or jxf == 0:
                k = base - 1.0
            else:
                k = base
            c.p(x, y, tom(PEDRA, k))
        # lascas e pintas
    g = np.random.default_rng(21)
    for _ in range(900):
        x, y = int(g.random() * W), int(g.random() * CHAO)
        if c.c[y, x, :3].sum() > 0.2:
            c.p(x, y, PEDRA[1] if g.random() < 0.6 else PEDRA[5])
    # rachaduras que descem em zigue-zague
    for (x, y, n) in ((40, 20, 26), (118, 60, 20), (196, 30, 16), (346, 68, 22), (384, 10, 30), (150, 8, 14)):
        for i in range(n):
            c.p(x, y, PEDRA[0])
            c.p(x + 1, y, PEDRA[4], 0.5)
            x += int(g.integers(-1, 2))
            y += 1
    # musgo: nas juntas de baixo e em manchas que escorrem
    musgo_m = suave(0.55, 0.75, N_GROSSO) * suave(CHAO - 46, CHAO, np.mgrid[0:H, 0:W][0].astype(np.float32))
    for y in range(CHAO):
        for x in range(W):
            m = musgo_m[y, x] * (0.6 + N_FINO[y, x] * 0.8)
            if m > 0.55:
                c.p(x, y, MUSGO[int(min(3, (m - 0.55) * 9 + N_FINO[y, x] * 1.5))], 0.85)
    # cornija do teto com dentículos
    for y in range(0, 9):
        for x in range(W):
            if y < 4:
                cor = PEDRA[1] if (x // 6) % 2 else PEDRA[0]
            elif y == 4:
                cor = PEDRA[5]
            elif y < 7:
                cor = PEDRA[3] if (x % 5) else PEDRA[1]
            elif y == 7:
                cor = PEDRA[4]
            else:
                cor = PEDRA[1]
            c.p(x, y, cor)
    # a abertura da claraboia no teto, de onde desce o feixe
    for y in range(0, 6):
        for x in range(PX + 4, PX + 25):
            d = abs(x + 0.5 - (PX + 14.5)) / 10.5
            if d < 1 - y * 0.06:
                c.p(x, y, misturar("#fff4d0", "#ffd890", d))
                vitral[y, x] = 0.85
        c.p(PX + 3 + y // 2, y, PEDRA[6]); c.p(PX + 25 - y // 2, y, PEDRA[2])
    # rodapé de pedra no pé da parede
    for x in range(W):
        c.p(x, CHAO - 4, PEDRA[5])
        c.p(x, CHAO - 3, PEDRA[3])
        c.p(x, CHAO - 2, PEDRA[2])
        c.p(x, CHAO - 1, PEDRA[1])

    # ── Nicho em arco: fundo recuado mais escuro, aduelas radiais, pilastras.
    for y in range(9, CHAO - 4):
        for x in range(nx - nr, nx + nr + 1):
            dx = x + 0.5 - nx
            if y < ny and math.hypot(dx, (y - ny) * 1.0) > nr:
                continue
            fila = y // 5
            jx = (x + fila * 4) % 13
            k = 1.6 + (N_MEDIO[y, x] - 0.5) * 1.2 + h01(fila, (x + fila * 4) // 13, 3) * 0.9
            if y % 5 == 0 or jx == 0:
                k = 0.6
            # o fundo do nicho fica mais escuro nas bordas (profundidade)
            k -= (abs(dx) / nr) ** 3 * 1.0
            c.p(x, y, tom(PEDRA, k))
    # aduelas do arco
    for y in range(0, ny + 1):
        for x in range(nx - nr - 7, nx + nr + 8):
            dx, dy = x + 0.5 - nx, y + 0.5 - ny
            d = math.hypot(dx, dy)
            if nr <= d < nr + 6:
                ang = math.atan2(-dy, dx)
                seg = ang / math.pi * 15
                junta = abs(seg - round(seg)) < 0.09
                fr = (d - nr) / 6
                if junta:
                    cor = PEDRA[0]
                elif fr < 0.18:
                    cor = PEDRA[6]
                elif fr > 0.82:
                    cor = PEDRA[1]
                else:
                    cor = tom(PEDRA, 4.2 + h01(int(round(seg)), 5) * 1.2 - fr * 1.4 + (N_FINO[y, x] - 0.5))
                c.p(x, y, cor)
    # pedra-chave
    for j in range(9):
        meia = 3 + j // 3
        for x in range(nx - meia, nx + meia + 1):
            c.p(x, ny - nr - 6 + j, CALC[4] if x < nx - meia + 2 else CALC[2] if x > nx + meia - 2 else CALC[3])
    c.p(nx, ny - nr - 3, METAIS["ouro"][4])
    for lado in (-1, 1):
        x0 = nx + lado * nr - (6 if lado < 0 else 0)
        for y in range(ny, CHAO - 4):
            for i in range(7):
                fr = i / 6 if lado < 0 else 1 - i / 6
                k = 4.6 - fr * 2.4 + (N_FINO[y, x0 + i] - 0.5)
                if (y - ny) % 8 == 7:
                    k = 1
                c.p(x0 + i, y, tom(PEDRA, k))
        c.ret(x0 - 1, ny, 9, 2, PEDRA[6])
        c.ret(x0 - 1, ny + 2, 9, 1, PEDRA[2])

    # ── Rosácea de vitral (pétalas de cor, chumbo e anel de pedra).
    rx, ry, rr = ROSA
    for y in range(ry - rr - 4, ry + rr + 5):
        for x in range(rx - rr - 4, rx + rr + 5):
            dx, dy = x + 0.5 - rx, y + 0.5 - ry
            d = math.hypot(dx, dy)
            if d > rr + 3.5:
                continue
            if d > rr:
                cor = PEDRA[6] if dy < -dx * 0.3 else PEDRA[4] if d < rr + 2 else PEDRA[2]
                if abs(d - rr - 2.4) < 0.5:
                    cor = PEDRA[1]
                c.p(x, y, cor)
                continue
            ang = math.atan2(dy, dx)
            petala = (ang / (2 * math.pi) * 12) % 1
            chumbo = abs(petala - 0.5) > 0.42 and d > 3.2
            anel = abs(d - 3.2) < 0.55 or abs(d - 6.8) < 0.5
            if chumbo or anel:
                c.p(x, y, "#141820")
                vitral[y, x] = 0.15
                continue
            if d < 3.2:
                cor = misturar("#ffe9a0", "#e8b040", d / 3.2)
                vitral[y, x] = 1.0
            elif d < 6.8:
                i = int(ang / (2 * math.pi) * 12 + 12) % 12
                cor = (hexa("#2c5ab8") if i % 2 else hexa("#a0242c")) * (0.85 + 0.3 * h01(x, y, 9))
                vitral[y, x] = 0.75
            else:
                i = int(ang / (2 * math.pi) * 24 + 24) % 24
                cor = (hexa("#3a8a6a"), hexa("#d8a032"), hexa("#4a6ad0"))[i % 3] * (0.8 + 0.3 * h01(x, y, 4))
                vitral[y, x] = 0.6
            c.p(x, y, cor)
    return c, vitral


def coluna(c: Camada, cx: int, larg: int, base_y: int, seed: int) -> None:
    """Coluna de cantaria: ábaco e capitel com volutas, fuste tijolo a tijolo (luz à esquerda), base com toro e plinto."""
    meia = larg // 2
    capt = 9
    fuste_ini = capt + 9
    fuste_fim = base_y - 9
    # fuste: fiadas de tijolos de pedra arredondados (sombra cilíndrica)
    for y in range(fuste_ini, fuste_fim):
        fila = (y - fuste_ini) // 5
        jy = (y - fuste_ini) % 5
        for i in range(-meia, meia + 1):
            x = cx + i
            t = (i + 0.5) / (meia + 0.5)
            cil = 4.9 - (t + 0.45) ** 2 * 2.6
            desl = 3 if fila % 2 else 0
            jx = (i + meia + desl) % 7
            b = h01(fila, (i + meia + desl) // 7, seed)
            k = cil + (b - 0.5) * 0.9 + (N_FINO[y % H, x % W] - 0.5) * 0.7
            if jy == 0:
                k = cil - 2.6
            elif jx == 0:
                k = cil - 2.0
            elif jy == 1:
                k += 0.5
            c.p(x, y, tom(PEDRA, k))
        c.p(cx - meia - 1, y, PEDRA[0])
        c.p(cx + meia + 1, y, PEDRA[0])
    # lascas e musgo no pé do fuste
    g = np.random.default_rng(seed)
    for _ in range(larg * 4):
        x, y = cx + int(g.integers(-meia, meia + 1)), int(g.integers(fuste_ini, fuste_fim))
        c.p(x, y, PEDRA[1])
    for i in range(-meia, meia + 1):
        n = int(g.integers(0, 9)) if g.random() < 0.6 else 0
        for j in range(n):
            c.p(cx + i, fuste_fim - 1 - j, MUSGO[min(3, 1 + (j < 2) + (g.random() < 0.3))], 0.9)
    # capitel: ábaco, equino com volutas e colarinho
    for y in range(capt, fuste_ini):
        j = y - capt
        if j < 3:
            w = meia + 4
            for i in range(-w, w + 1):
                c.p(cx + i, y, PEDRA[6] if j == 0 else PEDRA[4] if i < w - 2 else PEDRA[2])
        elif j < 7:
            w = meia + 3 - (j - 3)
            for i in range(-w, w + 1):
                t = i / max(w, 1)
                c.p(cx + i, y, tom(PEDRA, 5.4 - (t + 0.4) ** 2 * 2.2 - (j - 3) * 0.3))
            for lado in (-1, 1):
                c.p(cx + lado * (w + 1), y, PEDRA[5] if lado < 0 else PEDRA[2])
        else:
            for i in range(-meia - 1, meia + 2):
                c.p(cx + i, y, PEDRA[5] if j == 7 else PEDRA[1])
    for lado in (-1, 1):
        vx = cx + lado * (meia + 3)
        c.disco(vx, capt + 5, 1.8, (PEDRA[6], PEDRA[4], PEDRA[1]))
        c.p(vx, capt + 5, PEDRA[0])
    # base: toro, escócia e plinto
    for y in range(fuste_fim, base_y):
        j = y - fuste_fim
        w = meia + (1 if j < 2 else 0 if j < 4 else 2 if j < 6 else 3)
        for i in range(-w, w + 1):
            t = i / max(w, 1)
            k = 5.2 - (t + 0.45) ** 2 * 2.4 - (0.8 if j in (2, 3) else 0)
            if j == 6:
                k = 6
            if j == 8:
                k = 1.2
            c.p(cx + i, y, tom(PEDRA, k + (N_FINO[y, (cx + i) % W] - 0.5) * 0.6))


def estandarte(c: Camada, x0: int, y0: int, w: int, h: int, fase: float, seed: int) -> None:
    """Estandarte vermelho: vara de ferro com pontas de ouro, cordão, pano com dobras (4 tons e sombra), galão
    dourado, coroa de louros bordada, ponta em cauda e franja dourada."""
    ouro = METAIS["ouro"]
    corte = w // 2 + 1
    for j in range(h):
        v = j / h
        dx = round(math.sin(v * 2.2 + fase) * 0.8 * v)
        for i in range(w):
            if j > h - corte and abs(i - (w - 1) / 2) < (j - (h - corte)) * 0.95:
                continue
            dobra = math.sin(i / w * math.pi * 2.6 + fase * 1.7 + v * 1.1)
            k = 0.4 + (1 - dobra) * 1.3 + v * 0.5
            if i == w - 1:
                k += 1
            cor = tom(PANO, k + (h01(i, j, seed) - 0.5) * 0.35)
            if (i in (1, w - 2)) and 3 <= j < h - corte:
                cor = ouro[4] if dobra > 0.2 else ouro[3] if dobra > -0.4 else ouro[2]
            if j in (3, 4) and 1 <= i <= w - 2:
                cor = ouro[4] if j == 3 else ouro[2]
            if j in (h - corte - 2,) and 1 <= i <= w - 2:
                cor = ouro[3]
            c.p(x0 + i + dx, y0 + j, cor)
    # franja dourada nas duas pontas da cauda
    for j in range(h - corte, h + 1):
        off = (j - (h - corte)) * 0.95
        v = j / h
        dx = round(math.sin(v * 2.2 + fase) * 0.8 * v)
        for xx in (x0 + (w - 1) / 2 - off - 1, x0 + (w - 1) / 2 + off + 1):
            if j % 2 == 0:
                c.p(xx + dx, j + y0 + 1, ouro[3])
                c.p(xx + dx, j + y0 + 2, ouro[1], 0.8)
    # coroa de louros bordada e uma estrela
    cx, cy = x0 + w / 2 - 0.5, y0 + h * 0.36
    dx = round(math.sin(0.36 * 2.2 + fase) * 0.8 * 0.36)
    r = w * 0.3
    for lado in (-1, 1):
        for i in range(8):
            a = math.radians(250 - i * 19)
            x = cx + dx + lado * math.cos(a) * r
            y = cy - math.sin(a) * r
            c.p(x, y, ouro[3])
            c.p(x + lado * math.cos(a) * 1.2, y - math.sin(a) * 1.2, ouro[5] if i % 2 else ouro[4])
    c.p(cx + dx, cy - 1, ouro[5]); c.p(cx + dx - 1, cy, ouro[4]); c.p(cx + dx + 1, cy, ouro[4]); c.p(cx + dx, cy, ouro[6])
    c.p(cx + dx, cy + 1, ouro[3])
    # vara de ferro com pontas de ouro e o cordão
    c.ret(x0 - 3, y0 - 2, w + 6, 1, FERRO[3])
    c.ret(x0 - 3, y0 - 1, w + 6, 1, FERRO[1])
    for ex in (x0 - 4, x0 + w + 3):
        c.p(ex, y0 - 2, ouro[5]); c.p(ex, y0 - 1, ouro[2])
    c.linha(x0 - 2, y0 - 2, x0 + w // 2, y0 - 6, ouro[3])
    c.linha(x0 + w + 1, y0 - 2, x0 + w // 2, y0 - 6, ouro[2])
    c.p(x0 + w // 2, y0 - 7, FERRO[2])


def tocha(c: Camada, em: Camada, x: int, y: int, luzes: list, k: float = 1.0) -> None:
    """Tocha num suporte de ferro chumbado: placa com rebites, braço curvo, cesto e cabo de madeira; a chama vai na
    camada emissiva e a luz entra na lista."""
    # placa de ferro na coluna
    c.ret(x - 2, y + 2, 5, 9, FERRO[2])
    c.ret(x - 2, y + 2, 1, 9, FERRO[4])
    c.ret(x + 2, y + 2, 1, 9, FERRO[0])
    c.p(x, y + 3, FERRO[4]); c.p(x, y + 9, FERRO[4])
    # braço e cesto
    c.p(x, y + 1, FERRO[3]); c.p(x, y, FERRO[3])
    c.ret(x - 2, y - 2, 5, 2, FERRO[2]); c.ret(x - 2, y - 2, 5, 1, FERRO[4])
    for dx in (-2, 0, 2):
        c.p(x + dx, y - 3, FERRO[3])
    c.ret(x - 1, y - 4, 3, 2, MADEIRA[2])
    chama = [
        "..a..",
        ".aba.",
        ".aba.",
        "abcba",
        "abcca",
        "bcdcb",
        "bcddc",
        "cddec",
        ".dee.",
        ".ded.",
    ]
    cores = {"a": "#c8401a", "b": "#ff7a18", "c": "#ffb030", "d": "#ffe070", "e": "#fff6c8"}
    for j, linha in enumerate(chama):
        for i, ch in enumerate(linha):
            if ch in cores:
                em.p(x - 2 + i + (1 if j < 3 and x % 2 else 0), y - 4 - len(chama) + 1 + j, cores[ch])
    luzes.append((x, y - 8, k))


def castical(c: Camada, em: Camada, cx: int, base: int, alt: int, luzes: list) -> None:
    """Castiçal de pé alto em ferro e latão: tripé com garras, haste com nós, prato de pingos, três braços curvos e
    velas de cera escorrida acesas."""
    ouro = METAIS["ouro"]
    for dx in range(-5, 6):
        c.p(cx + dx, base - 1 - (abs(dx) < 3) - (abs(dx) < 1), FERRO[3] if dx < 0 else FERRO[1])
    for dx in (-5, 5):
        c.p(cx + dx, base, ouro[2]); c.p(cx + dx + (1 if dx < 0 else -1), base, FERRO[2])
    haste = [0.6] * alt
    for k in (3, alt // 2, alt - 3):
        haste[k] = 1.6
        haste[k + 1] = 1.1
    corpo_metal(c, cx, base - 3 - alt, haste, "ouro", reflexo=False, contorno=False)
    topo = base - 3 - alt
    c.ret(cx - 3, topo, 7, 1, ouro[4]); c.ret(cx - 3, topo + 1, 7, 1, ouro[1])
    for lado in (-1, 1):
        for i in range(8):
            a = i / 7 * math.pi / 2
            c.p(round(cx + lado * math.sin(a) * 6), round(topo - (1 - math.cos(a)) * 5 + 4), ouro[4] if lado < 0 else ouro[2])
    for dx, alt_v in ((-6, 4), (0, 6), (6, 4)):
        yb = topo - (1 if dx else 0) if not dx else topo - 1
        yb = topo - 1 if dx == 0 else topo + 0
        c.ret(cx + dx - 1, yb, 3, 1, ouro[3])
        c.ret(cx + dx, yb - alt_v, 1, alt_v, "#efe4cc")
        c.p(cx + dx, yb - alt_v, "#ffffff")
        c.p(cx + dx + 1, yb - alt_v + 1, "#d8c8a8")  # cera escorrida
        for (ddx, ddy, cor) in ((0, -1, "#ffb030"), (0, -2, "#ffe070"), (0, -3, "#fff6c8"), (-1, -2, "#ff8a20"), (1, -2, "#ff8a20"), (0, -4, "#ffb030")):
            em.p(cx + dx + ddx, yb - alt_v + ddy, cor)
        luzes.append((cx + dx, yb - alt_v - 3, 0.38))


# ─────────────────────────────── Piso e tapete ───────────────────────────────
def piso_x(u: float, y: float) -> float:
    return FUGA[0] + u * (y - FUGA[1]) / PISO_K


def chao() -> Camada:
    """Lajes de pedra em perspectiva (amostradas 3 x 3 por pixel), cada laje com tom próprio, borda de luz do lado de
    lá, juntas com musgo, rachaduras; e o tapete vermelho com galão dourado e barra bordada até o pódio."""
    c = Camada()
    fx, fy = FUGA
    ss = 3
    ys, xs = np.mgrid[CHAO * ss:H * ss, 0:W * ss].astype(np.float32)
    ys, xs = (ys + 0.5) / ss, (xs + 0.5) / ss
    prof = ys - fy
    u = (xs - fx) * PISO_K / prof
    v = PISO_K * PISO_F / prof
    fila = np.floor(v)
    u2 = u * 0.62 + (fila % 2) * 0.5
    iu, iv = np.floor(u2), fila
    chave = (iu * 1000 + iv)
    unic, inv = np.unique(chave, return_inverse=True)
    vals = np.array([h01(int(k // 1000) if k >= 0 else int(-((-k) // 1000)), int(k % 1000), 77) for k in unic], dtype=np.float32)
    b = vals[inv].reshape(u.shape)
    nf = np.asarray(Image.fromarray((N_FINO * 255).astype(np.uint8)).resize((W * ss, H * ss), Image.BILINEAR), dtype=np.float32)[CHAO * ss:] / 255
    nm = np.asarray(Image.fromarray((N_MEDIO * 255).astype(np.uint8)).resize((W * ss, H * ss), Image.BILINEAR), dtype=np.float32)[CHAO * ss:] / 255
    k = 2.6 + b * 2.0 + (nf - 0.5) * 1.2 + (nm - 0.5) * 0.9
    fu, fv = u2 % 1, v % 1
    k = np.where(fv < 0.12, k + 1.0, k)            # quina de luz (borda de lá)
    k = np.where(fv > 0.9, k - 0.8, k)
    junta = (fu < 0.04) | (fv < 0.05)
    k = np.where(junta, 0.5, k)
    pal = np.array([hexa(cc) for cc in PEDRA], dtype=np.float32)
    ki = np.clip(k, 0, 6)
    lo = np.floor(ki).astype(int)
    hi = np.minimum(lo + 1, 6)
    fr = (ki - lo)[..., None]
    fr = np.where(fr > 0.5, 1.0, 0.0)  # tons de paleta (pixel art), sem degradê contínuo
    cor = pal[lo] * (1 - fr) + pal[hi] * fr
    musgo = junta & (nm > 0.58)
    cor = np.where(musgo[..., None], hexa(MUSGO[1]) * 0.8 + hexa(MUSGO[2]) * 0.2 * nf[..., None], cor)
    cor = cor.reshape(H - CHAO, ss, W, ss, 3).mean((1, 3))
    c.c[CHAO:, :, :3] = cor
    c.c[CHAO:, :, 3] = 1
    # rachaduras nas lajes
    g = np.random.default_rng(81)
    for _ in range(16):
        x, y = g.random() * W, CHAO + 4 + g.random() * (H - CHAO - 6)
        for i in range(int(4 + g.random() * 10)):
            c.p(x, y, PEDRA[0])
            x += g.choice([-1, 0, 1]) + (1 if x > PX else -1) * 0.6
            y += g.random() * 0.8
    # tapete vermelho em perspectiva
    for y in range(BASE_Y - 8, H):
        xa, xb = piso_x(-TAPETE_U, y + 0.5), piso_x(TAPETE_U, y + 0.5)
        meia = (xb - xa) / 2
        vv = PISO_K * PISO_F / (y + 0.5 - fy)
        for x in range(int(xa) - 1, int(xb) + 2):
            d = (x + 0.5 - fx) / meia
            ad = abs(d)
            if ad > 1:
                continue
            if ad > 0.92:
                cor = METAIS["ouro"][4] if ad < 0.96 else METAIS["ouro"][2]
            elif 0.8 < ad < 0.84:
                cor = METAIS["ouro"][3]
            else:
                trama = ((x + y) % 2 == 0)
                dobra = 0.5 + 0.5 * math.sin(vv * 1.3 + d * 0.8)
                kk = 1.1 + dobra * 0.6 + (0.25 if trama else 0) + ad * 0.3
                cor = tom(PANO, kk)
                # barra bordada: losangos dourados a cada faixa
                fv = vv % 3
                if fv < 0.22 and ad < 0.78:
                    cor = METAIS["ouro"][3] if (int(d * 6 + 6) % 2) else PANO[3]
                if ad < 0.08 and (int(vv * 2) % 2):
                    cor = PANO[0]
            c.p(x, y, cor)
        c.p(int(xa) - 2, y, "#000000", 0.45)
        c.p(int(xb) + 2, y, "#000000", 0.3)
    return c


# ─────────────────────────────── Pódio ───────────────────────────────
DIGITOS = {
    1: ["..##..", ".###..", "####..", "..##..", "..##..", "..##..", "..##..", "..##..", "######"],
    2: [".####.", "##..##", "....##", "...##.", "..##..", ".##...", "##....", "##....", "######"],
    3: [".####.", "##..##", "....##", "..###.", "....##", "....##", "....##", "##..##", ".####."],
}


def brasao(c: Camada, cx: int, y0: int, w: int, h: int, metal: str, n: int, brilhos: list) -> None:
    """Brasão de metal embutido: escudo com aro chanfrado (claro em cima e à esquerda), campo com reflexo diagonal,
    numeral em relevo e rebites."""
    pal = METAIS[metal]
    meia = w / 2
    for j in range(h):
        v = j / (h - 1)
        mj = meia if v < 0.55 else meia * math.sqrt(max(0.0, 1 - ((v - 0.55) / 0.45) ** 2))
        for x in range(int(round(cx - mj)), int(round(cx + mj))):
            t = (x + 0.5 - cx) / meia
            borda = x <= cx - mj + 1.2 or x >= cx + mj - 1.2 or j <= 1 or (v > 0.55 and j >= h - 2)
            if borda:
                k = 5 if (t < 0.1 and v < 0.6) else 4 if t < 0 else 2 if v < 0.7 else 1
            else:
                diag = (t + v * 1.2)
                k = 4 if diag < 0.0 else 3 if diag < 0.65 else 2
                if abs(diag - 0.15) < 0.09:
                    k = 5
            c.p(x, y0 + j, pal[k])
        # contorno escuro
        c.p(int(round(cx - mj)) - 1, y0 + j, pal[0], 0.9)
        c.p(int(round(cx + mj)), y0 + j, pal[0], 0.9)
    c.ret(cx - meia, y0 - 1, w, 1, pal[0], 0.9)
    # numeral em relevo: sombra embaixo/à direita, face clara, quina branca
    dig = DIGITOS[n]
    dx0 = int(round(cx - 3))
    dy0 = y0 + int(h * 0.22)
    c.bitmap(dx0 + 1, dy0 + 1, dig, {"#": pal[0]})
    c.bitmap(dx0, dy0, dig, {"#": pal[5]})
    for j, linha in enumerate(dig):
        for i, ch in enumerate(linha):
            if ch == "#" and (j == 0 or dig[j - 1][i] != "#"):
                c.p(dx0 + i, dy0 + j, pal[6])
    for (rx, ry) in ((cx - meia + 2.5, y0 + 2.5), (cx + meia - 3.5, y0 + 2.5)):
        c.p(rx, ry, pal[6]); c.p(rx + 1, ry + 1, pal[1])
    brilhos.append((cx - meia + 2.5, y0 + 2.5, 0.8 if metal != "ouro" else 1.2))


def louros(c: Camada, cx: float, cy: float, r: float, metal: str) -> None:
    pal = METAIS[metal]
    for lado in (-1, 1):
        n = max(6, int(r * 1.7))
        for i in range(n):
            a = math.radians(245 - i * 140 / n)
            x = cx + lado * math.cos(a) * r
            y = cy - math.sin(a) * r * 1.05
            c.p(x, y, pal[2])
            c.p(x + lado * math.cos(a) * 1.3, y - math.sin(a) * 1.3, pal[4] if i % 2 else pal[5])
            if i % 2 == 0:
                c.p(x - lado * math.cos(a) * 1.1, y + math.sin(a) * 1.1, pal[3])
    c.p(cx - 1, cy + r + 1, PANO[1]); c.p(cx + 1, cy + r + 1, PANO[1]); c.p(cx, cy + r + 2, PANO[2])


def bloco(c: Camada, x0: int, y_topo: int, w: int, y_pe: int, seed: int, prof: int = 5) -> None:
    """Bloco de pedra lavrada: tampo visto de cima (fugindo para o eixo), cornija saliente, frente com almofada
    rebaixada (chanfro claro embaixo, sombra em cima), fiadas, lascas, rachaduras, musgo e base moldurada."""
    fx, fy = FUGA
    g = np.random.default_rng(seed)
    # tampo em perspectiva (trapézio que recua para o ponto de fuga)
    for j in range(prof):
        yy = y_topo - prof + j
        t = (prof - j) / (y_topo - fy)
        xa = x0 + (fx - x0) * t * 0.9 - 1
        xb = x0 + w + (fx - x0 - w) * t * 0.9 + 1
        for x in range(int(round(xa)), int(round(xb))):
            k = 5.2 + (N_FINO[yy, x % W] - 0.5) * 0.8 - j * 0.12
            if j == 0:
                k = 3.6
            c.p(x, yy, tom(CALC, k))
    # cornija: 3 linhas que sobram 1 px dos lados
    for j, k in enumerate((6, 4.6, 2.2)):
        for x in range(x0 - 1, x0 + w + 1):
            c.p(x, y_topo + j, tom(CALC, k + (N_FINO[y_topo + j, x % W] - 0.5) * 0.5))
    c.p(x0 - 1, y_topo + 2, CALC[1]); c.p(x0 + w, y_topo + 2, CALC[1])
    # frente
    y_ini, y_base = y_topo + 3, y_pe - 3
    for y in range(y_ini, y_base):
        for x in range(x0, x0 + w):
            t = (x - x0) / max(w - 1, 1)
            k = 3.5 + (N_MEDIO[y, x] - 0.5) * 1.1 + (N_FINO[y, x] - 0.5) * 0.9 + h01((y - y_ini) // 8, x // 11, seed) * 0.6
            k -= t * 0.5
            if (y - y_ini) % 8 == 7:
                k = 1.6
            c.p(x, y, tom(CALC, k))
        c.p(x0, y, CALC[4])
        c.p(x0 + w - 1, y, CALC[1])
    # almofada rebaixada (painel)
    m = 3
    pa, pb = x0 + m, x0 + w - m - 1
    qa, qb = y_ini + 2, y_base - 2
    if qb - qa > 6:
        for y in range(qa, qb + 1):
            for x in range(pa, pb + 1):
                k = 2.8 + (N_FINO[y, x] - 0.5) * 0.8 + (N_MEDIO[y, x] - 0.5) * 0.6
                if y == qa:
                    k = 1.3          # sombra da aresta de cima
                elif x == pa:
                    k = 1.9
                elif y == qb:
                    k = 5.4          # chanfro iluminado embaixo
                elif x == pb:
                    k = 4.4
                c.p(x, y, tom(CALC, k))
    # base moldurada
    for j, k in enumerate((5.2, 3.0, 1.6)):
        for x in range(x0 - 1, x0 + w + 1):
            c.p(x, y_base + j, tom(CALC, k + (N_FINO[(y_base + j) % H, x % W] - 0.5) * 0.5))
    # lascas, rachaduras e musgo
    for _ in range(w * (y_pe - y_topo) // 110):
        lx, ly = x0 + 1 + int(g.random() * (w - 3)), y_ini + int(g.random() * (y_base - y_ini - 1))
        c.p(lx, ly, CALC[1]); c.p(lx - 1, ly - 1, CALC[5])
    for lado in (0, 1):  # rachaduras perto das quinas (longe do brasão)
        x, y = (x0 + 2 + g.random() * 3) if lado == 0 else (x0 + w - 3 - g.random() * 3), y_ini + g.random() * 4
        for i in range(int(4 + g.random() * 7)):
            c.p(x, y, CALC[0])
            c.p(x + 1, y, CALC[5], 0.5)
            x += (g.choice([-1, 0, 1]) * 0.6) + (-0.25 if lado == 0 else 0.25)
            y += 1
    for lado in (x0, x0 + w - 1):
        for i in range(int(2 + g.random() * 5)):
            c.p(lado + (i if lado == x0 else -i) * 0.6, y_base - 1 - int(g.random() * 3), MUSGO[int(1 + g.random() * 2.9)], 0.9)


def podio(brilhos: list) -> tuple[Camada, Camada]:
    """O pódio: degrau largo, 2.º (esquerda), 3.º (direita) e 1.º (centro, mais alto), cada um com brasão e numeral
    em ouro, prata e bronze; pano vermelho com franja; as taças. Devolve (pódio, taça grande) em camadas separadas,
    porque a taça recebe a luz própria na montagem."""
    c = Camada()
    # degrau largo
    bloco(c, PX - 62, BASE_Y - 12, 124, BASE_Y, 31, prof=6)
    for x in range(PX - 63, PX + 63):
        c.p(x, BASE_Y, "#05060a", 0.7)
    # friso lavrado no degrau largo: canal com losangos em relevo e rosetas nos cantos
    fy0 = BASE_Y - 8
    for x in range(PX - 58, PX + 58):
        c.p(x, fy0 - 1, CALC[1]); c.p(x, fy0 + 5, CALC[5])
        for j in range(5):
            c.p(x, fy0 + j, CALC[2] if j < 2 else CALC[3])
    for x in range(PX - 55, PX + 55, 7):
        for (dx, dy, k) in ((0, 0, 6), (-1, 1, 5), (0, 1, 4), (1, 1, 3), (0, 2, 2), (-2, 2, 5), (2, 2, 2), (-1, 3, 4), (1, 3, 2), (0, 4, 1)):
            c.p(x + dx, fy0 + dy, CALC[k])
    for rx in (PX - 60, PX + 59):
        c.disco(rx, fy0 + 2, 2.2, (CALC[6], CALC[4], CALC[1]))
        c.p(rx, fy0 + 2, METAIS["ouro"][4])
    # 2.º, 3.º e 1.º
    pe = BASE_Y - 13
    bloco(c, PX - 52, 96, 30, pe, 33)
    bloco(c, PX + 22, 103, 30, pe, 35)
    bloco(c, PX - 22, TACA_TOPO, 44, pe, 37)
    # pano vermelho sobre a frente do 1.º lugar, com galão, franja e borlas
    for j in range(7):
        meia = 19 - j * 0.2
        for x in range(round(PX - meia), round(PX + meia)):
            dobra = math.sin((x - PX) * 0.75 + j * 0.06)
            c.p(x, TACA_TOPO + 3 + j, tom(PANO, 1.2 - dobra * 0.9 + j * 0.08))
    c.ret(PX - 19, TACA_TOPO + 3, 38, 1, METAIS["ouro"][4])
    c.ret(PX - 18, TACA_TOPO + 9, 36, 1, METAIS["ouro"][3])
    for x in range(PX - 18, PX + 18, 2):
        c.p(x, TACA_TOPO + 10, METAIS["ouro"][4]); c.p(x, TACA_TOPO + 11, METAIS["ouro"][2])
    for x in range(PX - 15, PX + 16, 5):
        c.p(x, TACA_TOPO + 6, METAIS["ouro"][4]); c.p(x + 1, TACA_TOPO + 6, METAIS["ouro"][2])
    for lado in (-1, 1):  # borlas
        bx = PX + lado * 19
        c.p(bx, TACA_TOPO + 10, METAIS["ouro"][5]); c.ret(bx - 1, TACA_TOPO + 11, 3, 3, METAIS["ouro"][3])
        c.p(bx - 1, TACA_TOPO + 11, METAIS["ouro"][5]); c.p(bx, TACA_TOPO + 14, METAIS["ouro"][2])
    # brasões (o do 1.º entre dois ramos de louro)
    louros(c, PX, TACA_TOPO + 22, 13, "ouro")
    brasao(c, PX, TACA_TOPO + 14, 16, 19, "ouro", 1, brilhos)
    brasao(c, PX - 37, 101, 14, 16, "prata", 2, brilhos)
    brasao(c, PX + 37, 107, 13, 14, "bronze", 3, brilhos)
    # taças pequenas: prata no 2.º, bronze no 3.º, sobre plintos de madeira
    for (cx, yb, metal, hh) in ((PX - 37, 96, "prata", 14), (PX + 37, 103, "bronze", 12)):
        c.ret(cx - 4, yb - 3, 9, 3, MADEIRA[2]); c.ret(cx - 4, yb - 3, 9, 1, MADEIRA[4]); c.ret(cx + 3, yb - 2, 1, 2, MADEIRA[1])
        c.p(cx, yb - 2, METAIS["ouro"][4])
        larg = perfil(PERFIL_TACA, hh, hh)
        corpo_metal(c, cx, yb - 3 - hh, larg, metal)
        pal = METAIS[metal]
        for lado in (-1, 1):
            for i in range(6):
                a = i / 5 * math.pi
                c.p(round(cx + lado * (larg[1] + 0.5 + math.sin(a) * 2.2)), round(yb - 3 - hh + 1 + (1 - math.cos(a)) * 2.2),
                    pal[4] if lado < 0 else pal[2])
        brilhos.append((cx - larg[2] * 0.45, yb - 3 - hh + 2, 0.9))
    # pétalas e confete pousados nos degraus
    g = np.random.default_rng(41)
    for _ in range(34):
        x = PX - 60 + g.random() * 120
        if abs(x - PX) < 22:
            y = TACA_TOPO - 1 - g.random() * 3 if g.random() < 0.3 else BASE_Y - 13 - g.random() * 4
        elif x < PX:
            y = 95 - g.random() * 3 if g.random() < 0.4 else BASE_Y - 13 - g.random() * 4
        else:
            y = 102 - g.random() * 3 if g.random() < 0.4 else BASE_Y - 13 - g.random() * 4
        c.p(x, y, ("#e83a4a", "#ff7a8a", METAIS["ouro"][4], METAIS["ouro"][5], "#c82038")[int(g.random() * 5)])

    # a grande taça de ouro
    t = Camada()
    # plinto de mármore escuro com friso de ouro
    yb = TACA_TOPO
    for j, (meia, k) in enumerate(((12, 2.0), (12, 4.8), (11, 3.2), (11, 3.0), (10, 3.2), (9, 5.2), (9, 2.4))):
        yy = yb - 1 - j
        for x in range(PX - meia, PX + meia + 1):
            tt = (x - PX) / meia
            kk = k + (0.8 if tt < -0.4 else -0.9 if tt > 0.5 else 0) + (h01(x, yy, 5) - 0.5) * 0.5
            t.p(x, yy, tom(("#141016", "#2a2430", "#423a48", "#5e5464", "#82788a", "#aaa0b0", "#d4ccd8"), kk))
    for x in range(PX - 10, PX + 11, 2):
        t.p(x, yb - 4, METAIS["ouro"][4] if x < PX else METAIS["ouro"][3])
    topo_pl = yb - 8
    hc = 30
    larg = perfil(PERFIL_TACA, hc, 36)
    yt = topo_pl - hc
    corpo_metal(t, PX, yt, larg, "ouro")
    # alças grandes em S
    pal = METAIS["ouro"]
    for lado in (-1, 1):
        for i in range(19):
            a = i / 18 * math.pi
            r = 6.5
            x = PX + lado * (larg[2] + 0.3 + math.sin(a) * r)
            y = yt + 2 + (1 - math.cos(a)) * 7.2
            t.p(x, y, pal[5] if (lado < 0 and a < 1.7) else pal[3] if lado < 0 else pal[3] if a < 1.4 else pal[2])
            t.p(x + lado, y, pal[2] if lado < 0 else pal[1])
            t.p(x - lado, y + 0.5, pal[4] if lado < 0 else pal[2], 0.8)
        t.p(PX + lado * (larg[2] + 0.3), yt + 16, pal[4])
    # tampa com a estrela no alto
    tampa = [2, 4.5, 6.5, 8, 9.5, 10.5, 11.5]
    corpo_metal(t, PX, yt - len(tampa), tampa, "ouro")
    corpo_metal(t, PX, yt - len(tampa) - 2, [1, 1.6], "ouro", reflexo=False)   # botão da tampa
    for x in range(PX - 11, PX + 12):  # aba da tampa com friso
        t.p(x, yt - 1, pal[2] if x > PX + 3 else pal[4] if x < PX - 5 else pal[3])
        if (x - PX) % 3 == 0:
            t.p(x, yt - 3, pal[5] if x < PX else pal[2])
    ys_ = yt - len(tampa) - 5
    for y in range(ys_ - 5, ys_ + 5):
        for x in range(PX - 5, PX + 6):
            dx, dy = x + 0.5 - PX, y + 0.5 - ys_
            ang = math.atan2(dy, dx) + math.pi / 2
            raio = 4.4 * (0.5 + 0.5 * abs(math.cos(ang * 2.5)))
            if math.hypot(dx, dy) <= raio:
                t.p(x, y, pal[6] if dx < -0.5 and dy < 0 else pal[5] if dx < 0.5 else pal[3])
    # faixas gravadas, pedras e o louro em relevo no bojo
    for (yy, kk) in ((yt + 3, 2), (yt + 13, 2)):
        for x in range(round(PX - larg[yy - yt]), round(PX + larg[yy - yt]) + 1):
            t.p(x, yy, pal[kk] if x > PX - larg[yy - yt] * 0.5 else pal[3])
            if (x - PX) % 3 == 0:
                t.p(x, yy + 1, pal[5] if x < PX else pal[4])
    for (dx, cor) in ((-9, "#2e6ad8"), (0, "#e8304a"), (9, "#2ec86a")):
        gx, gy = PX + dx, yt + 8
        t.ret(gx - 1, gy - 1, 3, 3, cor)
        t.p(gx - 1, gy - 1, "#ffffff")
        t.p(gx + 1, gy + 1, "#000000", 0.4)
        t.p(gx - 2, gy, pal[5]); t.p(gx + 2, gy, pal[2])
    brilhos += [(PX - 8, yt + 5, 2.2), (PX - 4, yt - 8, 1.6), (PX - 3, yt + 26, 1.0), (PX - 1, ys_ - 2, 1.8)]
    return c, t


# ─────────────────────────────── Montagem com luz ───────────────────────────────
def ampliar(arr: np.ndarray) -> np.ndarray:
    return arr.repeat(ESC, 0).repeat(ESC, 1)


def _caixa(arr: np.ndarray, r: int, eixo: int) -> np.ndarray:
    pad = [(0, 0)] * arr.ndim
    pad[eixo] = (r + 1, r)
    a = np.pad(arr, pad, mode="edge")
    s = np.cumsum(a, axis=eixo, dtype=np.float64)
    n = arr.shape[eixo]
    alto = np.take(s, np.arange(2 * r + 1, 2 * r + 1 + n), axis=eixo)
    baixo = np.take(s, np.arange(0, n), axis=eixo)
    return ((alto - baixo) / (2 * r + 1)).astype(np.float32)


def desfocar(arr: np.ndarray, raio: float) -> np.ndarray:
    if raio <= 0:
        return arr
    r = max(1, int(round(raio * 0.85)))
    out = arr.astype(np.float32)
    for _ in range(3):
        out = _caixa(out, r, 0)
        out = _caixa(out, r, 1)
    return out


def desfocar_rgba(arr: np.ndarray, raio: float) -> np.ndarray:
    if raio <= 0:
        return arr
    pm = arr.copy()
    pm[:, :, :3] *= pm[:, :, 3:4]
    d = desfocar(pm, raio)
    a = np.maximum(d[:, :, 3:4], 1e-4)
    d[:, :, :3] = d[:, :, :3] / a
    d[:, :, 3:4] = np.clip(d[:, :, 3:4], 0, 1)
    return d


GY, GX = np.mgrid[0:H * ESC, 0:W * ESC].astype(np.float32)


def luz_pontual(cx, cy, raio, achatar: float = 1.0) -> np.ndarray:
    d2 = ((GX - cx * ESC) / (raio * ESC)) ** 2 + ((GY - cy * ESC) / (raio * ESC * achatar)) ** 2
    return np.exp(-d2 * 2.2)


def luz_faixas(cx, cy, raio, achatar: float = 1.0, faixas: int = 5) -> np.ndarray:
    """Luz pontual com a borda em faixas (degraus de intensidade, como nos jogos em pixel art)."""
    l = luz_pontual(cx, cy, raio, achatar)
    return np.round(l * faixas) / faixas * 0.6 + l * 0.4


def sobre(base: np.ndarray, cam: np.ndarray) -> np.ndarray:
    a = cam[:, :, 3:4]
    return base * (1 - a) + cam[:, :, :3] * a


def montar() -> Image.Image:
    luzes: list = []
    brilhos: list = []
    fundo, vitral = parede()
    arq = Camada()
    em = Camada()
    # colunas: duas no escuro (lado do texto), duas ladeando o pódio, uma na borda direita
    coluna(arq, 52, 15, CHAO + 2, 51)
    coluna(arq, 150, 13, CHAO + 2, 52)
    coluna(arq, 214, 13, CHAO + 2, 53)
    coluna(arq, 362, 13, CHAO + 2, 54)
    # estandartes: dois junto do nicho, um apagado no escuro da esquerda e um na direita
    est = Camada()
    estandarte(est, 228, 14, 13, 50, 0.4, 61)
    estandarte(est, 335, 14, 13, 50, 1.7, 62)
    estandarte(est, 95, 14, 12, 44, 2.5, 63)
    estandarte(est, 382, 12, 12, 46, 0.9, 64)
    tocha(arq, em, 214, 56, luzes, 1.0)
    tocha(arq, em, 362, 56, luzes, 1.0)
    piso = chao()
    pod, taca = podio(brilhos)
    # castiçais de pé alto dos dois lados do pódio, no piso
    luzes_c: list = []
    castical(pod, em, PX - 67, 143, 22, luzes_c)
    castical(pod, em, PX + 66, 143, 22, luzes_c)

    # Composição em 3x (o fundo um pouco desfocado: profundidade de campo; o pódio nítido)
    base = fundo.c.copy()
    for cam in (est, arq):
        a = cam.c[:, :, 3:4]
        base[:, :, :3] = base[:, :, :3] * (1 - a) + cam.c[:, :, :3] * a
    base_a = desfocar_rgba(ampliar(base), 0.6)
    piso_a = ampliar(piso.c)
    pod_a = ampliar(pod.c)
    taca_a = ampliar(taca.c)

    img = np.zeros((H * ESC, W * ESC, 3), dtype=np.float32)
    img = sobre(img, base_a)
    img = sobre(img, piso_a)

    xs, ys = GX / ESC, GY / ESC
    # ── Luz: noite azul-ardósia de ambiente, mais fraca à esquerda; tochas; a taça; o feixe; a rosácea.
    amb = hexa("#4a5a8c") * 0.62
    luz = np.ones_like(img) * amb
    luz *= (0.62 + 0.38 * suave(40, 300, xs))[:, :, None]
    luz *= (0.8 + 0.2 * suave(0, 90, ys))[:, :, None]
    # luar frio e fraco de uma janela fora do quadro, só para desenhar a pedra do lado do texto
    luz += luz_pontual(120, 20, 110, 0.9)[:, :, None] * hexa("#5a70b0") * 0.28
    for (lx, ly, k) in luzes:
        luz += luz_faixas(lx, ly, 62, 1.0)[:, :, None] * hexa("#ff9a48") * 1.25 * k
        luz += luz_pontual(lx, ly, 16)[:, :, None] * hexa("#ffd890") * 0.9 * k
    # a taça é a fonte quente que ilumina o pódio
    tx, ty = PX, TACA_TOPO - 26
    luz += luz_faixas(tx, ty + 14, 84, 0.9)[:, :, None] * hexa("#ffb860") * 1.1
    luz += luz_pontual(tx, ty + 6, 30, 1)[:, :, None] * hexa("#ffe0a0") * 0.45
    for (lx, ly, k) in luzes_c:
        luz += luz_faixas(lx, ly, 34, 1.0)[:, :, None] * hexa("#ffa850") * 0.75 * k
        luz += luz_pontual(lx, ly, 8)[:, :, None] * hexa("#ffe0a0") * 0.8 * k
    # poça de luz do feixe sobre o pódio e o tapete
    luz += luz_pontual(PX + 2, BASE_Y - 6, 66, 0.4)[:, :, None] * hexa("#ffc878") * 0.7
    luz += luz_faixas(PX, BASE_Y + 6, 100, 0.3)[:, :, None] * hexa("#ffb060") * 0.9
    for (lx, ly, k) in luzes:  # a tocha também acende o piso embaixo dela
        luz += luz_pontual(lx, CHAO + 10, 40, 0.35)[:, :, None] * hexa("#ff9a48") * 0.5 * k
    # luz fria da rosácea no fundo do nicho
    luz += luz_pontual(ROSA[0], ROSA[1] + 6, 40, 1.1)[:, :, None] * hexa("#6a8ad8") * 0.45
    vit_a = ampliar(vitral[:, :, None])[:, :, 0]
    luz_fundo = luz * (1 - vit_a[:, :, None]) + vit_a[:, :, None] * 1.5
    img = img * luz_fundo

    # sombra de contato do pódio no piso e no tapete (a luz vem de cima e da frente)
    sombra = np.zeros((H, W), dtype=np.float32)
    sombra[BASE_Y:BASE_Y + 6, PX - 66:PX + 67] = 1
    sombra = desfocar(ampliar(sombra[:, :, None]), 5)[:, :, 0]
    img *= (1 - sombra * 0.45)[:, :, None]

    # reflexo da taça e do pódio no piso polido (só fora do tapete, fraco)
    # no pódio, a luz cai com a distância da taça (as pontas do degrau largo ficam mais na sombra)
    pod_luz = luz * (0.62 + 0.5 * luz_pontual(PX, 96, 74, 0.8))[:, :, None]
    pod_rgb = pod_a[:, :, :3] * pod_luz
    # quina de luz quente no alto de cada degrau (a taça acende as arestas)
    na_taca = luz_pontual(tx, ty, 34, 1.3)[:, :, None]
    taca_luz = luz * 0.36 + na_taca * hexa("#ffd890") * 0.3 + hexa("#ffcc70") * 0.16
    taca_rgb = taca_a[:, :, :3] * taca_luz
    img = img * (1 - pod_a[:, :, 3:4]) + pod_rgb * pod_a[:, :, 3:4]
    img = img * (1 - taca_a[:, :, 3:4]) + taca_rgb * taca_a[:, :, 3:4]
    # contraluz fria: borda esquerda/direita da taça acesa pela rosácea
    a_t = taca.c[:, :, 3]
    borda = np.zeros_like(a_t)
    borda[:, 1:] = np.maximum(borda[:, 1:], a_t[:, 1:] * (1 - a_t[:, :-1]))
    borda[:, :-1] = np.maximum(borda[:, :-1], a_t[:, :-1] * (1 - a_t[:, 1:]))
    img += ampliar(borda[:, :, None]) * hexa("#9ab8ff") * 0.35

    # ── O feixe volumétrico: da claraboia (fora do quadro, em cima) até a taça, com faixas e poeira.
    fx0, fx1 = PX + 14, PX
    t = np.clip(ys / (TACA_TOPO + 4), 0, 1.25)
    centro = fx0 + (fx1 - fx0) * t
    larg = 9 + 22 * t
    feixe = np.exp(-((xs - centro) / larg) ** 4 * 1.6)
    faixas = 0.6 + 0.4 * np.sin((xs - centro) * 0.55 + 1.2) ** 2
    ar = feixe * faixas * np.clip(1.15 - t * 0.45, 0, 1) * (ys < TACA_TOPO + 8)
    ar += feixe * 0.5 * np.clip(1 - (ys - TACA_TOPO - 8) / 30, 0, 1) * (ys >= TACA_TOPO + 8)
    ar_taca = 1 - 0.92 * taca.c[:, :, 3].repeat(ESC, 0).repeat(ESC, 1)
    img += desfocar(ar[:, :, None], 2) * hexa("#ffe2a8") * 0.3 * ar_taca[:, :, None]
    img += desfocar(ar[:, :, None], 14) * hexa("#ffc878") * 0.2 * (0.4 + 0.6 * ar_taca[:, :, None])
    # aura dourada da taça (o ouro brilha no ar à volta dela)
    aura = luz_pontual(tx, ty - 2, 38, 1.15) * (1 - 0.7 * (1 - ar_taca))
    img += aura[:, :, None] * hexa("#ffc050") * 0.55
    img += desfocar(ampliar(taca.c[:, :, 3:4]), 6) * hexa("#ffb840") * 0.35 * ar_taca[:, :, None]
    # raios que a taça devolve em leque (o ouro reflete)
    ang = np.arctan2(GY - ty * ESC, GX - tx * ESC)
    r = np.hypot(GX - tx * ESC, (GY - ty * ESC) * 1.2) / ESC
    leque = np.zeros_like(r)
    g = np.random.default_rng(91)
    for _ in range(14):
        a0 = -math.pi / 2 + g.normal(0, 0.95)
        leque += np.exp(-((ang - a0) / (0.025 + g.random() * 0.06)) ** 2) * (0.4 + g.random() * 0.7)
    leque *= np.exp(-r / 70) * np.clip((r - 14) / 16, 0, 1) * (GY < (TACA_TOPO - 2) * ESC)
    img += desfocar(leque[:, :, None], 2) * hexa("#ffcf70") * 0.22
    # poeira no feixe
    for _ in range(1400):
        X, Y = int(g.random() * (W * ESC - 3)), int(g.random() * (H * ESC - 3))
        k = ar[Y, X] * (0.3 + g.random() * 0.9)
        if k > 0.08:
            tam = 2 if g.random() < 0.75 else 3
            img[Y:Y + tam, X:X + tam] += hexa("#fff0c8") * k * 0.7
    # confete e faíscas douradas no ar, mais densos em volta do feixe; alguns vermelhos e prateados
    for i in range(260):
        x = PX + g.normal(0, 34)
        y = 6 + g.random() * 118
        if not (190 < x < 392):
            continue
        X, Y = int(x * ESC), int(y * ESC)
        perto = float(np.exp(-((x - PX) / 46) ** 2))
        dentro = ar[min(Y, H * ESC - 1), min(X, W * ESC - 1)]
        cor = ("#ffe08a", "#f4c64a", "#fff6d8", "#e84a52", "#cfd8e8")[min(4, int(g.random() ** 1.6 * 5))]
        k = 0.35 + dentro * 1.6 + perto * 0.4
        if g.random() < 0.5:
            w_, h_ = (3, 2) if g.random() < 0.5 else (2, 3)
        else:
            w_, h_ = 2, 2
        if 0 <= Y < H * ESC - 3 and 0 <= X < W * ESC - 3:
            img[Y:Y + h_, X:X + w_] = img[Y:Y + h_, X:X + w_] * 0.3 + hexa(cor) * k
    # faíscas que sobem da taça
    for i in range(40):
        a = g.normal(-math.pi / 2, 0.6)
        d = 8 + g.random() ** 0.7 * 46
        x, y = tx + math.cos(a) * d, ty - 4 + math.sin(a) * d * 0.9
        X, Y = int(x * ESC), int(y * ESC)
        if 3 < X < W * ESC - 3 and 3 < Y < H * ESC - 3:
            k = (1 - d / 60) * 1.6
            img[Y:Y + 2, X:X + 2] += hexa("#fff2b0") * k
            img[Y + 2:Y + 4, X:X + 1] += hexa("#ffb040") * k * 0.4

    # ── Emissivos: chamas das tochas, a rosácea (já acesa pela luz), brilhos de metal.
    em_a = ampliar(em.c)
    img = img * (1 - em_a[:, :, 3:4]) + em_a[:, :, :3] * 1.6 * em_a[:, :, 3:4]
    img += desfocar(em_a[:, :, :3] * em_a[:, :, 3:4], 4) * 1.2
    img += desfocar(em_a[:, :, :3] * em_a[:, :, 3:4], 14) * 0.8
    for (bx, by, kb) in brilhos:
        X, Y = int(bx * ESC + 1), int(by * ESC + 1)
        if not (10 < X < W * ESC - 10 and 10 < Y < H * ESC - 10):
            continue
        perto = float(luz[Y, X].mean())
        forca = kb * min(1.8, 0.35 + perto * 1.1)
        rr = 3 + int(forca * 3.2)
        for d in range(-rr, rr + 1):
            kk = (1 - abs(d) / (rr + 1)) ** 2 * forca * 0.9
            img[Y + d, X] += kk * hexa("#fff4d8")
            img[Y, X + d] += kk * hexa("#fff4d8")
    return acabamento(img)


def acabamento(img: np.ndarray) -> Image.Image:
    """Bloom, mapeamento de tom, correção de cor (ouro nas luzes, ardósia nas sombras), contraste, área calma do texto
    fundindo para #0d111b na borda esquerda, vinheta e grão."""
    lum = img.mean(2, keepdims=True)
    claro = np.clip(img * np.clip((lum - 0.85) * 4, 0, 1), 0, 2)
    img = img + desfocar(claro, 10) * 0.3 + desfocar(claro, 36) * 0.28
    # mapeamento de tom (Reinhard suave): não estoura o ouro
    img = img / (1 + img * 0.32) * 1.22
    q, f = hexa("#ffd8a0"), hexa("#1a2a5a")
    lum = np.clip(img.mean(2, keepdims=True), 0, 1)
    img = img * (0.78 + 0.22 * (lum * q + (1 - lum) * (f * 0.5 + 0.5)))
    img = np.clip((img - 0.45) * 1.08 + 0.45, 0, 1.4)
    xs, ys = GX / (W * ESC), GY / (H * ESC)
    # lado do texto: escurece e perde contraste aos poucos (sem corte)
    calma = 0.5 + 0.5 * suave(0.1, 0.56, xs)
    lum = img.mean(2, keepdims=True)
    img = (img * (0.55 + 0.45 * calma[:, :, None]) + lum * 0.45 * (1 - calma[:, :, None])) * calma[:, :, None]
    # vinheta
    v = (xs - 0.68) ** 2 * 1.0 + (ys - 0.5) ** 2 * 1.6
    img *= (1 - np.clip(v - 0.08, 0, 1) * 1.1)[:, :, None]
    # fusão com o fundo do banner na borda esquerda
    alvo = hexa("#0d111b")
    k = (0.92 * (1 - suave(0.0, 0.3, xs)) + 0.62 * (1 - suave(0.28, 0.52, xs)) * suave(0.0, 0.3, xs))[:, :, None]
    img = img * (1 - k) + alvo * k
    g = np.random.default_rng(97)
    img += (g.random(img.shape[:2]).astype(np.float32)[:, :, None] - 0.5) * 0.018
    return Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8))


def main() -> None:
    img = montar()
    PASTA.mkdir(parents=True, exist_ok=True)
    for nome, tam, q in (("banner-ranking", None, 84), ("banner-ranking-600", (600, 240), 84)):
        destino = PASTA / f"{nome}.webp"
        (img if tam is None else img.resize(tam, Image.LANCZOS)).save(destino, quality=q, method=6)
        print(nome, img.size if tam is None else tam, destino.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
