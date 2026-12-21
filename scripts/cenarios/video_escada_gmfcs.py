#!/usr/bin/env python3
"""Cenário HD-2D dos vídeos do Orto Questões: A ESCADA DO GMFCS (vídeo 36, paralisia cerebral, 09/12/2026).

Arte original feita por código (numpy + PIL), na técnica de scripts/cenarios/video_reabilitacao.py: pintada em pixel
art 640 x 360, camada por camada (classe Camada, sementes fixas, rampas de 5 a 7 tons com pontilhado ordenado), e
montada em 3x (1920 x 1080) com a luz calculada por pixel: desfoque por camada, manchas de sol nos patamares com a
sombra dos caixilhos, feixe volumétrico com poeira, chamas com queda em degraus, bloom, mapeamento de tom, correção de
cor, vinheta e grão.

A cena: o saguão de um prédio antigo e aconchegante, visto de frente em projeção oblíqua (a profundidade sobe e vai
um pouco para a direita). Uma escada larga de pedra e carvalho sobe em diagonal da esquerda-baixo para a direita-alto,
com CINCO PATAMARES grandes ligados por lances curtos de três degraus, a passadeira vermelha com varões de latão
subindo por toda ela. Cada patamar guarda o objeto que decide um nível do GMFCS, na ordem da numeração e da leitura
(da esquerda para a direita, de baixo para cima: quanto mais alto o degrau, maior o comprometimento motor):

  Nível I   (patamar de baixo)  o par de botinhas de corrida de couro vermelho com cravos na sola: anda, corre e pula.
  Nível II  o corrimão de madeira com suportes de ferro (o da parede e o da frente, com balaústres de ferro torcido,
            subindo o lance até o nível III): anda e sobe escada segurando o corrimão.
  Nível III o andador de freixo com rodinhas na frente: anda com apoio de mão.
  Nível IV  a cadeira de rodas de madeira e vime com rodas grandes e aro de impulsão: a criança se impulsiona sozinha.
  Nível V   (patamar de cima, junto da janela alta) a cadeira de encosto alto estofado, apoio de cabeça com aba,
            apoio lateral do tronco, cinto e perna elevada, com rodas pequenas e manoplas para quem empurra: é transportada.

Pontos para o vídeo, em pixels de 1920 x 1080 (o motor escreve "Nível I"... por cima em texto, e a coruja pousa):
  nível  centro do tampo do patamar  pouso da coruja (pés)  centro do rótulo (reboco livre)
  I      (244, 945)                  (162, 957)             (162, 720)
  II     (614, 837)                  (531, 849)             (531, 612)
  III    (982, 729)                  (900, 741)             (900, 504)
  IV     (1352, 621)                 (1269, 633)            (1269, 396)
  V      (1754, 513)                 (1602, 525)            (1584, 288)
O pouso fica na metade esquerda de cada patamar, na frente, com o objeto atrás e à direita; acima dele há reboco
calmo até o rótulo (cabe a coruja de 220 x 160 entre os dois). Rótulos de até ~200 px de largura não encostam nas
lamparinas, no quadro nem na janela. Em pixels da arte (640 x 360) é dividir por 3 (POUSO e ROTULO, abaixo). A metade
esquerda de cima é a parede calma (reboco, friso e o nicho raso com o jarro de galhos secos), para o título da capa.

O saguão: teto de tábuas com a viga mestra cintada de ferro e mísulas, friso pintado a estêncil, reboco caiado com
manchas e rachaduras, o lambri de carvalho que sobe acompanhando a escada (rodapé em degraus, corrimão de cadeira),
o nicho raso em arco, o quadro de paisagem de moldura dourada, a janela alta em arco à direita (aduelas, caixilho com
mainel, vidros de chumbo, jardim e telhados lá fora, a lanterna de vela no peitoril), uma lamparina de vidro em mão de
ferro sobre cada patamar, a face da escada em cantaria de arenito com o limão lavrado, musgo e hera, a porta em arco
do vão de baixo com a lanterna, as dobradiças de ferro e a argola, a grelha de ventilação e o nicho da lenha, o piso
de ladrilhos e a samambaia em primeiro plano. Os objetos ficam virados para a esquerda (na oblíqua é o lado que mostra
a frente das cadeiras). Sem pessoas, sem símbolos, sem texto.

Horas: manha (sol claro entrando pela janela, lamparinas baixinhas), tarde (sol baixo laranja, feixe comprido,
lamparinas acesas), noite (luar azul pela janela, lamparinas e a lanterna como luzes principais).
Saída: public/pixel/videos/escada-gmfcs-{manha,tarde,noite}.webp (1920 x 1080) e escada-gmfcs-{hora}-960.webp.
Uso: ~/.venv-aula/bin/python scripts/cenarios/video_escada_gmfcs.py [manha] [tarde] [noite]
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

# ── Geometria da escada (pixels da arte). Projeção oblíqua: um ponto à profundidade z (0 = beira da frente do degrau,
# 1 = encostado na parede) fica DX à direita e D acima da beira.
DX, D = 7, 22
CHAO_F = 352                                   # beira da frente do piso do saguão
PAT_L = [30, 153, 276, 399, 522]               # começo (x da beira) de cada patamar, do nível I ao V
PAT_R = [126, 249, 372, 495, W + 12]           # fim
PAT_Y = [326, 290, 254, 218, 182]              # altura da beira de cada patamar
NIVEIS = ("I", "II", "III", "IV", "V")
POUSO = [(PAT_L[k] + 14, PAT_Y[k] - 7) for k in range(5)]     # pés da coruja (metade livre, na frente)
ROTULO = [(PAT_L[k] + 22, PAT_Y[k] - 86) for k in range(4)] + [(528, 96)]   # centro do rótulo
JAN = (568, 18, 634, 116)                      # vão da janela alta (x0, y0, x1, y1)
ARANDELAS = [(PAT_R[k] - 16 + DX, PAT_Y[k] - D - 58) for k in range(4)]   # chama de cada lamparina
LANTERNA = (582, 106)                          # chama da lanterna no peitoril (nível V)
LUZ_PORTA = (446, 259)                         # chama da lanterna sobre a porta do vão de baixo
QUADRO = (318, 38, 424, 108)                   # moldura do quadro de paisagem na parede


def _degraus() -> list:
    """(xa, xb, ty, patamar ou -1) de todos os degraus, de baixo para cima."""
    s = [(-12, 12, CHAO_F, -1), (12, 21, 344, -1), (21, PAT_L[0], 335, -1)]
    for k in range(5):
        s.append((PAT_L[k], PAT_R[k], PAT_Y[k], k))
        if k < 4:
            for j in range(3):
                s.append((PAT_R[k] + 9 * j, PAT_R[k] + 9 * (j + 1), PAT_Y[k] - 9 * (j + 1), -1))
    return s


DEGRAUS = _degraus()


def _perfis() -> tuple[np.ndarray, np.ndarray]:
    """FUNDO[x]: onde a parede encontra a escada (em degraus); RAMPA[x]: a mesma linha alisada nos lances (o lambri)."""
    fundo = np.full(W, CHAO_F - D, np.float32)
    for (xa, xb, ty, _k) in DEGRAUS:
        a, b = max(0, xa + DX), min(W, xb + DX)
        if b > a:
            fundo[a:b] = ty - D
    rampa_ = np.full(W, PAT_Y[0] - D, np.float32)
    for k in range(5):
        a, b = PAT_L[k] + DX, min(W, PAT_R[k] + DX)
        rampa_[a:b] = PAT_Y[k] - D
        if k < 4:
            x0, x1 = PAT_R[k] + DX, PAT_L[k + 1] + DX
            for x in range(x0, min(W, x1)):
                rampa_[x] = PAT_Y[k] - D - 36 * (x - x0) / (x1 - x0)
    return fundo, rampa_


FUNDO, RAMPA = _perfis()
FRENTE = np.full(W, float(CHAO_F), np.float32)                 # altura da beira da frente em cada coluna
for (_xa, _xb, _ty, _k) in DEGRAUS[1:]:
    FRENTE[max(0, _xa):max(0, min(W, _xb))] = _ty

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



MOGNO = rampa(["#140806", "#24100a", "#381a10", "#4e2616", "#66341e", "#804428", "#9c5834", "#b87048"])
TAPETE = rampa(["#240606", "#3a0c0a", "#541410", "#6e1c16", "#8a261c", "#a63426", "#c04a34"])
TAPETE_B = rampa(["#0a0e16", "#121a28", "#1c283a", "#28384e", "#364a64"])
BORRACHA = rampa(["#3e382e", "#5e5646", "#807662", "#a29880", "#c2b89c", "#dcd4b8"])
ESMALTE = rampa(["#0a1612", "#12241e", "#1c362c", "#28483a", "#365c4a", "#4a725c"])           # jarro vidrado
ARENITO = rampa(["#1a130c", "#2a1f15", "#3c2d1f", "#504029", "#665235", "#7e6644", "#987c56", "#b09468"])
LENHA = rampa(["#3a2412", "#5a3a1c", "#7a5228", "#9a6c38", "#b8884a", "#d0a462"])             # topo das toras


def em_z(x, ty, z):
    """Ponto da beira (x, ty) levado à profundidade z do degrau."""
    return (x + DX * z, ty - D * z)


# ─────────────────────────────── Parede do saguão ───────────────────────────────
def parede() -> Camada:
    c = Camada()
    n_l, n_f = fbm(11, 40), ruido(12, 3)
    RK = RAMPA[None, :]
    BK = FUNDO[None, :]
    # Teto (y < 4): tábuas escuras com as juntas; viga mestra (4..13) com veio, rachas, cintas de ferro e rebites.
    teto = Y < 4
    c.r(teto, clip(0.18 + 0.1 * hash2(np.floor(X / 9), 0, 3) + 0.08 * (Y > 2)), MADEIRA)
    c.m(teto & ((X % 9) < 1), "#050302", 0.8)
    veio = ruido(14, 18, 1)
    viga = rect(0, 4, W, 13)
    tv = 0.5 + 0.25 * (veio - 0.5) + 0.22 * (Y < 6) - 0.25 * (Y > 11) + 0.05 * n_f
    c.r(viga, clip(tv), MADEIRA)
    c.m(viga & (veio > 0.74) & (n_f > 0.45), "#0c0604", 0.55)
    c.m(viga & (np.abs(veio - 0.3) < 0.01), "#8e5c35", 0.5)
    for xc in range(52, W, 104):
        cinta = rect(xc, 4, xc + 5, 13)
        c.r(cinta, clip(0.45 + 0.3 * (X == xc) - 0.3 * (X == xc + 4) + 0.12 * (Y < 6)), FERRO)
        for yy in (6, 10):
            rebite(c, xc + 2, yy, FERRO)
    for xm in (8, 206, 404):
        mis = poly([(xm, 13), (xm + 14, 13), (xm + 12, 19), (xm + 9, 22), (xm + 5, 22), (xm + 2, 19)])
        c.r(mis, clip(0.6 - 0.05 * (Y - 13) + 0.15 * (X < xm + 4) - 0.2 * (X > xm + 10) + 0.06 * (n_f - 0.5)), PEDRA)
        c.m(mis & (np.abs(Y - 18) < 0.5), "#1a1816", 0.6)
    c.m(rect(0, 13, W, 14), "#000000", 0.6)
    # Friso a estêncil (y 14..23): fundo ocre, ramo ondulando, folhas e bagas; tinta descascada.
    bar = rect(0, 14, W, 24)
    c.r(bar, clip(0.4 + 0.1 * (n_l - 0.5) + 0.06 * (n_f - 0.5)), OCRE)
    onda = 19 + 2.6 * np.sin(X * 2 * math.pi / 28)
    c.m(bar & (np.abs(Y - onda) < 0.7), "#3a4c2e")
    for x0 in range(0, W + 14, 14):
        up = ((x0 // 14) % 2) == 0
        yb = 19 + 2.6 * math.sin(x0 * 2 * math.pi / 28)
        fy_ = yb - 2.6 if up else yb + 2.6
        c.r(elip(x0 + 4, fy_, 2.4, 1.2) & bar, clip(0.55 + 0.3 * (Y < fy_)), SALVIA)
        c.p(x0 + 10, yb + (2 if up else -2), "#9a3226")
        c.p(x0 + 11, yb + (2 if up else -2), "#c0503a")
    c.m(bar & (fbm(15, 9) > 0.66), "#b8a482", 0.35)
    for yl, cor in ((14, "#2a1c0c"), (15, "#c89c4a"), (22, "#c89c4a"), (23, "#2a1c0c")):
        c.m(rect(0, yl, W, yl + 1), cor, 0.8)
    # Reboco caiado: manchas, escorridos, cal mais grossa, sombra do friso e rachaduras.
    reb = (Y >= 24) & (Y < RK - 30)
    escorre = ruido(16, 6, 40)
    tr = 0.54 + 0.2 * (n_l - 0.5) + 0.1 * (n_f - 0.5) - 0.12 * (escorre > 0.72) * np.clip(1 - (Y - 24) / 110, 0, 1)
    tr -= 0.16 * np.clip((32 - Y) / 8, 0, 1)
    tr += 0.04 * ((ruido(17, 1.4) > 0.6) & (ruido(18, 7) > 0.5))
    c.r(reb, clip(tr), CAL)
    # Falha do reboco mostrando o tijolo, só no alto da direita (longe do título e dos rótulos).
    falha = reb & (fbm(19, 20) > 0.7) & rect(458, 28, 512, 92)
    fy2 = np.floor(Y / 4)
    jj = ((Y % 4) < 1) | (((X + (fy2 % 2) * 5) % 10) < 1)
    tb = 0.5 + 0.22 * (hash2(np.floor((X + (fy2 % 2) * 5) / 10), fy2, 7) - 0.5) + 0.1 * (n_f - 0.5)
    c.r(falha, clip(tb), TIJOLO)
    c.m(falha & jj, "#3a3024")
    borda_f = falha & ~(np.roll(falha, 1, 0) & np.roll(falha, -1, 0) & np.roll(falha, 1, 1) & np.roll(falha, -1, 1))
    c.m(borda_f, "#d4c29e", 0.7)
    c.m(np.roll(borda_f, 1, 0) & falha, "#1a120a", 0.5)
    g = np.random.default_rng(20)
    for _ in range(7):
        x, y = g.uniform(300, W - 80), g.uniform(28, 60)
        pts = [(x, y)]
        for _k in range(int(g.integers(4, 9))):
            x += g.uniform(-3, 3)
            y += g.uniform(1.5, 4)
            pts.append((x, y))
        c.m(traco(pts) & reb, "#3a3022", 0.5)
    # Fuligem das lamparinas subindo no reboco.
    for (fx, fy) in ARANDELAS:
        fu = np.exp(-((X - fx) / (2.5 + (fy - Y).clip(0) * 0.12)) ** 2) * np.clip(1 - (fy - 6 - Y) / 34, 0, 1) * (Y < fy - 6)
        c.escurecer(fu * 0.35 * (0.8 + 0.4 * n_f), 1.0, "#1a120a")

    # Nicho raso em arco no alto da esquerda (calmo): aduelas baixas, fundo recuado, peitoril e o jarro de galhos.
    nx0, nx1, ny0, ny1 = 78, 132, 44, 168
    ncx, nrr = (nx0 + nx1) / 2, (nx1 - nx0) / 2
    ncy = ny0 + nrr

    def no_nicho(f=0.0):
        arco = (Y < ncy) & (np.hypot(X + 0.5 - ncx, Y + 0.5 - ncy) <= nrr - f)
        reto = (Y >= ncy) & (X >= nx0 + f) & (X < nx1 - f) & (Y < ny1)
        return arco | reto

    vao = no_nicho(0)
    moldura = no_nicho(-5) & ~vao & (Y < ny1)
    ang = np.arctan2(Y - ncy, X - ncx)
    bloco = np.where(Y < ncy, np.floor((ang + math.pi) / (math.pi / 7)), 20 + np.floor((Y - ncy) / 9))
    junta = np.where(Y < ncy, np.abs(((ang + math.pi) % (math.pi / 7))) < 0.04, ((Y - ncy) % 9) < 1)
    c.r(moldura, clip(0.58 + 0.1 * hash2(bloco, X > ncx, 21) + 0.06 * (n_f - 0.5) - 0.2 * junta), CAL)
    c.m(moldura & ~np.roll(moldura, 1, 0), "#ccba98", 0.4)
    fundo_n = vao & no_nicho(3)
    c.r(fundo_n, clip(0.3 + 0.12 * (n_l - 0.5) + 0.06 * (n_f - 0.5) + 0.06 * (Y - ny0) / (ny1 - ny0)), CAL)
    c.r(vao & ~no_nicho(3), np.where(X > ncx, 0.44, 0.2) + 0.0 * Y, CAL)           # espessura (esquerda na sombra)
    c.m(vao & (Y < ncy) & ~no_nicho(5) & no_nicho(3), "#2a2018", 0.3)
    c.r(rect(nx0 - 4, ny1, nx1 + 4, ny1 + 4), clip(0.6 - 0.1 * (Y - ny1) + 0.06 * (n_f - 0.5)), PEDRA)
    c.m(rect(nx0 - 4, ny1, nx1 + 4, ny1 + 1), "#a89a80", 0.5)
    c.m(rect(nx0 - 3, ny1 + 4, nx1 + 3, ny1 + 6), "#000000", 0.4)
    # Jarro vidrado com bojo, gargalo, alças e o esmalte escorrido; galhos secos com sementes.
    jx, jb = ncx, ny1
    corpo = elip(jx, jb - 17, 13, 14) & (Y < jb - 1)
    c.r(corpo, clip(0.62 - 0.32 * (X - jx + 13) / 26 + 0.25 * np.clip((jb - 20 - Y) / 10, 0, 1) - 0.1 * (Y > jb - 6)), ESMALTE)
    escorrido = corpo & (Y > jb - 12) & (np.sin(X * 1.3) * 2 + jb - 9 < Y)
    c.r(escorrido, clip(0.3 + 0.2 * (X < jx)), TERRA)
    c.r(rect(jx - 8, jb - 2, jx + 8, jb), 0.3, TERRA)
    c.r(rect(jx - 5, jb - 36, jx + 5, jb - 29), clip(0.55 - 0.35 * (X - jx + 5) / 10), ESMALTE)
    c.r(rect(jx - 7, jb - 38, jx + 7, jb - 35), clip(0.7 - 0.4 * (X - jx + 7) / 14), ESMALTE)
    for sx in (-1, 1):
        tubo(c, [(jx + sx * 5, jb - 34), (jx + sx * 11, jb - 33), (jx + sx * 12, jb - 26)], 1.0, ESMALTE)
    c.m(elip(jx - 5, jb - 22, 1.5, 4), "#8ab09a", 0.5)
    g = np.random.default_rng(22)
    for k in range(9):
        a = -math.pi / 2 + (k - 4) * 0.16 + g.normal(0, 0.05)
        x, y = jx + (k - 4) * 0.6, jb - 37
        pts = [(x, y)]
        comp = 36 + g.uniform(0, 30)
        for s_ in range(14):
            a += g.normal(0, 0.06)
            x += math.cos(a) * comp / 14
            y += math.sin(a) * comp / 14
            pts.append((x, y))
            if s_ > 6 and g.random() < 0.35:
                b = a + g.choice([-0.8, 0.8])
                c.m(traco([(x, y), (x + math.cos(b) * 5, y + math.sin(b) * 5)]), "#6a5434", 0.85)
        c.m(traco(pts), "#5a4428")
        for (px_, py_) in pts[-5:]:
            if g.random() < 0.7:
                c.p(px_ + g.normal(0, 1.2), py_ + g.normal(0, 1.2), "#c8b47c")
                c.p(px_ + g.normal(0, 1.2), py_ + g.normal(0, 1.2), "#a8905a")

    # Lambri de carvalho que sobe com a escada: corrimão de cadeira, montantes, almofadas e o rodapé em degraus.
    u = Y - (RK - 30)
    lam = u >= 0
    veio_l = ruido(23, 14, 1.2)
    c.r(lam, clip(0.4 + 0.14 * (veio_l - 0.5)), CARVALHO)
    c.m(lam & (u < 1) & (u >= -1), "#000000", 0.0)
    cap = lam & (u < 5)
    c.r(cap, clip(0.6 + 0.32 * (u < 1) + 0.12 * ((u >= 1) & (u < 2)) - 0.34 * (u >= 4)), CARVALHO)
    c.m((u >= -1) & (u < 0), "#000000", 0.35)
    c.m(lam & (u >= 5) & (u < 6), "#0c0804", 0.55)
    px = (X - 10) % 30
    estrutura = lam & (u >= 6)
    rodape = lam & (Y >= BK - 6)
    painel = estrutura & ~rodape & (px > 4) & (px < 28) & (u >= 10) & (Y < BK - 10)
    c.r(estrutura & ~painel & ~rodape,
        clip(0.48 + 0.16 * ((px < 2) | (u < 8)) - 0.22 * ((px > 28) | (Y > BK - 12)) + 0.1 * (veio_l - 0.5)), CARVALHO)
    alm = painel & (px > 6) & (px < 26) & (u >= 12) & (Y < BK - 12)
    c.r(painel & ~alm, clip(0.36 + 0.2 * ((px < 6) | (u < 12)) - 0.12 * ((px >= 26) | (Y >= BK - 12))), CARVALHO)
    c.r(alm, clip(0.46 + 0.14 * (veio_l - 0.5) + 0.04 * np.sin(px * 0.7)), CARVALHO)
    c.m(alm & ((px == 7) | (u == 12)), "#cca068", 0.25)
    c.m(lam & ((px == 0) | (px == 29)) & (u >= 6), "#140c06", 0.55)
    c.r(rodape, clip(0.34 + 0.3 * (Y == BK - 6) - 0.04 * (Y - BK + 6) + 0.08 * (veio_l - 0.5)), MADEIRA)
    c.m(lam & (ruido(24, 2) > 0.87) & (Y > BK - 18), "#0a0604", 0.35)
    return c


# ─────────────────────────────── Janela alta e o que se vê por ela ───────────────────────────────
def vista() -> tuple[np.ndarray, np.ndarray]:
    """Lá fora: céu da hora, nuvens, o sol ou a lua, telhados de telha com chaminés, a copa de uma tília e o jardim.
    Devolve (rgb, brilho extra)."""
    P = PERIODO
    x0, y0, x1, y1 = JAN
    ceu = {"manha": ("#5c9ade", "#9ccaf0", "#e6f2f2"), "tarde": ("#4a3c82", "#d27c86", "#ffd08a"),
           "noite": ("#050b22", "#0c1a42", "#1e2e60")}[P]
    a, b, c_ = (hexa(x) for x in ceu)
    t = np.clip((Y - y0) / (y1 - y0 - 20), 0, 1)
    tq = (np.floor(t * 14 + (ruido(401, 3) - 0.5) * 1.3) / 14)[:, :, None]
    rgb = np.where(tq < 0.55, a + (b - a) * (tq / 0.55), b + (c_ - b) * np.clip((tq - 0.55) / 0.45, 0, 1))
    extra = np.zeros((H, W, 3), np.float32)
    if P == "manha":
        nuv = ruido(402, 16, 6) * 0.6 + ruido(403, 6, 3) * 0.4
        forma = np.clip((nuv - 0.5) * 5, 0, 1) * np.clip(1 - np.abs(Y - 46) / 20, 0, 1)
        rgb = rgb + (hexa("#ffffff") - rgb) * (np.floor(forma * 4) / 4 * 0.75)[:, :, None]
        d = np.hypot(X - 584, Y - 34)
        rgb = rgb + hexa("#fff6d8") * (np.clip(1 - d / 22, 0, 1) ** 2 * 0.9)[:, :, None]
        disco = d < 4.5
        rgb[disco] = hexa("#fffbe8")
        extra[disco] = hexa("#fff8e0") * 1.3
        for (bx, by) in ((612, 40), (618, 44)):
            for k in (-2, -1, 1, 2):
                rgb[int(by - (abs(k) == 2)), int(bx + k)] = hexa("#3a4a60")
    elif P == "tarde":
        nuv = ruido(404, 12, 2.5)
        faixa = np.clip((nuv - 0.55) * 4, 0, 1) * np.clip(1 - np.abs(Y - 56) / 22, 0, 1)
        rgb = rgb + (hexa("#ff9a7a") - rgb) * (np.floor(faixa * 3) / 3 * 0.55)[:, :, None]
        d = np.hypot(X - 590, (Y - 76) * 1.15)
        rgb = rgb + hexa("#ffc870") * (np.clip(1 - d / 34, 0, 1) ** 2 * 0.9)[:, :, None]
        disco = d < 6
        rgb[disco] = hexa("#fff4c8")
        extra[disco] = hexa("#fff0c0") * 1.4
    else:
        g = np.random.default_rng(405)
        for _ in range(40):
            x, y = int(x0 + 2 + g.random() * (x1 - x0 - 4)), int(y0 + 2 + g.random() ** 1.3 * 56)
            rgb[y, x] += hexa("#dfe6ff") * (0.35 + g.random() * 0.7)
        mx, my = 590, 38
        lua = np.hypot(X - mx, Y - my)
        rgb += (np.exp(-lua / 11) * 0.45)[:, :, None] * hexa("#8aa6e0")
        disco = (lua < 5) & ~(np.hypot(X - mx - 2.5, Y - my + 1.5) < 4.2)
        rgb[disco] = hexa("#f4f2e0")
        extra[disco] = hexa("#e8ecff") * 0.6
    # Telhados vizinhos: águas de telha em fiadas, cumeeira, duas chaminés com fumacinha.
    cor_t = {"manha": ("#7a3a28", "#a8563a"), "tarde": ("#6a2e2a", "#b0604a"), "noite": ("#141420", "#1e1e2e")}[P]
    tel = (Y > 88 - np.clip((X - 572) * 0.5, 0, 8) + np.clip((X - 600) * 0.5, 0, 30)) & (Y < 100)
    fiada = ((Y.astype(np.int32) % 3) == 0)
    tt = hexa(cor_t[0]) + (hexa(cor_t[1]) - hexa(cor_t[0])) * (0.5 + 0.4 * hash2(np.floor(X / 3), np.floor(Y / 3), 406))[:, :, None]
    rgb = np.where(tel[:, :, None], np.where(fiada[:, :, None], tt * 0.7, tt), rgb)
    cor_c = {"manha": "#9a8a78", "tarde": "#a07868", "noite": "#22222e"}[P]
    for (cx_, ytop) in ((580, 74), (612, 84)):
        ch = rect(cx_, ytop, cx_ + 4, 96)
        rgb = np.where(ch[:, :, None], hexa(cor_c) * np.where(X > cx_ + 2, 0.8, 1.05)[:, :, None], rgb)
        rgb = np.where(rect(cx_ - 1, ytop, cx_ + 5, ytop + 2)[:, :, None], hexa(cor_c) * 1.15, rgb)
    # Copa da tília à direita e o jardim embaixo (sebe e canteiro).
    cv = {"manha": ("#2e5a32", "#4e7e40", "#8ab060"), "tarde": ("#3a3a26", "#6a5a30", "#c8904a"),
          "noite": ("#08141a", "#0e2024", "#1c3236")}[P]
    lado = -1 if P == "manha" else 1
    g = np.random.default_rng(409)
    copas = np.zeros((H, W), bool)
    tom = np.zeros((H, W), np.float32)
    for _ in range(26):
        x, y = 620 + g.random() * 18, 40 + g.random() * 56
        r = 5 + g.random() * 6
        m = elip(x, y, r, r * 0.9)
        k = np.clip(0.5 + 0.45 * lado * (X - x) / r - 0.35 * (Y - y) / r, 0, 1)
        tom = np.where(m, k, tom)
        copas |= m
    tom = tom * 0.8 + 0.2 * ruido(410, 1.6)
    cop = np.where((tom < 0.35)[:, :, None], hexa(cv[0]), np.where((tom < 0.68)[:, :, None], hexa(cv[1]), hexa(cv[2])))
    rgb = np.where(copas[:, :, None], cop, rgb)
    sebe = Y >= 100 + 1.2 * np.sin(X * 0.6)
    ts = np.clip(0.5 + 0.3 * (ruido(412, 1.5) - 0.5) + 0.3 * (Y < 103), 0, 1)
    rgb = np.where(sebe[:, :, None], hexa(cv[0]) + (hexa(cv[1]) - hexa(cv[0])) * ts[:, :, None], rgb)
    flores = ["#d84a4a", "#f0c84a", "#f4f0e8", "#c870c0"] if P != "noite" else ["#4a2a3a", "#4a4630", "#5a5a6a"]
    g = np.random.default_rng(415)
    for _ in range(30):
        x, y = x0 + g.random() * (x1 - x0), 104 + g.random() * 10
        rgb[int(y), int(x)] = hexa(flores[int(g.integers(0, len(flores)))])
    if P == "noite":
        rgb *= 0.9
        g = np.random.default_rng(419)
        for _ in range(8):
            x, y = int(x0 + 3 + g.random() * (x1 - x0 - 6)), int(98 + g.random() * 16)
            extra[y, x] = hexa("#d8ff7a") * (0.8 + g.random() * 0.8)
            rgb[y, x] = hexa("#e8ff9a")
    return rgb.astype(np.float32), extra


def janela() -> tuple[Camada, Camada, np.ndarray]:
    """A janela alta em arco: aduelas de pedra com fecho, vão recuado, caixilho de carvalho com mainel e travessa,
    vidros de chumbo, peitoril com pingadeira. Devolve (albedo, emissivo, transmissão 0..1)."""
    c, e = Camada(), Camada()
    trans = np.zeros((H, W), np.float32)
    rgb, extra = vista()
    nf = ruido(31, 2)
    x0, y0, x1, y1 = JAN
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
    hb = hash2(bloco, X > cx, 32)
    ta = 0.5 + 0.2 * hb + 0.12 * (X < cx) + 0.06 * (nf - 0.5)
    junta = np.where(Y < cyA, np.abs(((ang + math.pi) % (math.pi / 9))) < 0.035, ((Y - cyA) % 8) < 1)
    c.r(fora, clip(ta - 0.3 * junta), PEDRA)
    c.m(fora & ~np.roll(fora, 1, 0), "#a89a80", 0.6)
    c.m(fora & ~np.roll(fora, 1, 1), "#90826e", 0.5)
    c.m(fora & (ruido(36, 1.5) > 0.8) & (Y > cyA), "#2a3a1e", 0.5)                  # líquen na pedra
    fecho = rect(cx - 5, y0 - 9, cx + 5, y0 + 3) & ~vao
    c.r(fecho, clip(0.66 + 0.15 * (X < cx - 3) - 0.2 * (X > cx + 3) + 0.06 * (nf - 0.5)), PEDRA)
    c.m(rect(cx - 2, y0 - 6, cx + 2, y0 - 2) & ~vao, "#4e463e")
    c.p(cx, y0 - 4, "#90826e")
    revel = vao & ~dentro(4)
    c.r(revel, np.where(X > cx, 0.18, 0.42) + 0.06 * nf, CAL)
    vid = dentro(4)
    quadro = vid & ~dentro(6)
    mainel = vid & (np.abs(X + 0.5 - cx) < 1.6)
    mad = quadro | mainel                                   # só o mainel: sem travessa, para não formar cruz
    c.r(mad, clip(0.45 + 0.25 * (~np.roll(mad, 1, 0)) - 0.2 * (~np.roll(mad, -1, 1)) + 0.06 * (nf - 0.5)), CARVALHO)
    chumbo = vid & ~mad & ((((X - x0 - 2) % 8) < 1) | (((Y - y0) % 11) < 1))
    vidro = vid & ~mad & ~chumbo
    c.m(chumbo, "#18181c")
    cel = hash2(np.floor((X - x0 - 2) / 8), np.floor((Y - y0) / 11), 33)
    transp = 0.66 + 0.28 * cel
    tint = np.where((cel > 0.86)[:, :, None], hexa("#d8f0c8"), np.where((cel < 0.1)[:, :, None], hexa("#c8dcf0"), 1.0))
    reflexo = 0.08 * ((((X - x0 - 2) % 8) == 1) & (((Y - y0) % 11) < 4))
    e.c[vidro, :3] = (rgb * transp[:, :, None] * tint + reflexo[:, :, None])[vidro]
    e.c[vidro, :3] += extra[vidro]
    e.c[vidro, 3] = 1.0
    c.m(vidro, "#000000")
    trans += vidro * transp + chumbo * 0.12
    # Tranqueta de latão no mainel e o peitoril de pedra com a pingadeira.
    c.r(rect(cx - 2, 88, cx + 2, 92), 0.6, LATAO)
    c.r(rect(x0 - 6, y1, x1 + 6, y1 + 4), clip(0.66 - 0.12 * (Y - y1) + 0.06 * (nf - 0.5)), PEDRA)
    c.m(rect(x0 - 6, y1, x1 + 6, y1 + 1), "#b0a088", 0.6)
    c.m(rect(x0 - 4, y1 + 4, x1 + 4, y1 + 6), "#000000", 0.5)
    return c, e, trans


# ─────────────────────────────── A escada ───────────────────────────────
def escada() -> tuple[Camada, np.ndarray]:
    """A escada: tampos de tábuas de carvalho com a passadeira vermelha (barra azul, filete dourado e losangos), os
    espelhos dos lances vistos pela esquerda com os varões de latão, o bocel de carvalho, a cornija de pedra e a face
    em cantaria (fiadas, juntas, lascas, musgo, hera), a porta em arco do vão de baixo e o nicho da lenha.
    Devolve (camada, ty do tampo de cada pixel, 0 fora dos tampos)."""
    c = Camada()
    nf = ruido(52, 2)
    veio = ruido(53, 14, 1)
    la_ = ruido(54, 1.3)
    ty_tampo = np.zeros((H, W), np.float32)

    def passadeira(face, z, u, gasto, base_v):
        run = face & (z >= 0.26) & (z <= 0.8)
        zp = (z - 0.26) / 0.54
        borda = (zp < 0.12) | (zp > 0.88)
        filete = ((zp >= 0.12) & (zp < 0.2)) | ((zp > 0.8) & (zp <= 0.88))
        dm = np.abs(((u + 0.0) % 10) - 5) / 5 + np.abs((zp - 0.5) / 0.22)
        c.r(run, clip(base_v + 0.08 * (la_ - 0.5) + gasto), TAPETE)
        c.r(run & borda, clip(base_v - 0.05 + 0.1 * (la_ - 0.5)), TAPETE_B)
        c.m(run & filete, "#c8983c", 0.75)
        c.m(run & ~borda & ~filete & (dm < 0.55), "#c89c4a", 0.55)
        c.m(run & ~borda & ~filete & (dm < 0.2), "#2a3a50", 0.7)
        return run

    # Tampos.
    for i, (xa, xb, ty, k) in enumerate(DEGRAUS):
        top = poly([(xa, ty), (xb, ty), (xb + DX, ty - D), (xa + DX, ty - D)]) & (Y <= ty)
        if i == 0:
            continue
        ty_tampo[top] = ty
        z = clip((ty - Y) / D)
        u = X - DX * z
        tab = np.floor(z * 5)
        fz = z * 5 - tab
        off = hash2(tab, i, 61) * 40
        seg = np.floor((u + off) / 34)
        fs = (u + off) / 34 - seg
        junta = (fz * D / 5) < 0.9
        emenda = (fs * 34) < 1
        prego = ((fs * 34) >= 1.5) & ((fs * 34) < 2.5) & ((fz * D / 5) >= 1.6) & ((fz * D / 5) < 2.6)
        v = 0.5 + 0.14 * hash2(tab, seg, 62) + 0.1 * (veio - 0.5) - 0.14 * z
        c.r(top, clip(v), CARVALHO)
        c.m(top & junta, "#140c06", 0.6)
        c.m(top & emenda & ~junta, "#22140a", 0.7)
        c.m(top & prego & ~junta, "#0e0e12")
        c.m(top & (Y >= ty - 0.5), "#e0b878", 0.55)                                   # quina do bocel
        gasto = 0.06 * np.exp(-(((u - (xa + xb) / 2) / max(12, (xb - xa) / 2.5)) ** 2))
        passadeira(top, z, u, gasto, 0.5)
        c.m(top & (np.abs(z - 0.24) < 0.03), "#0a0604", 0.35)                         # sombra da beira do tapete
    # Espelhos dos lances (faces que olham para a esquerda) com o tapete descendo e o varão de latão.
    for i in range(1, len(DEGRAUS)):
        xa1, _xb1, ty1, _k = DEGRAUS[i]
        ty0 = DEGRAUS[i - 1][2]
        face = poly([(xa1, ty0), (xa1, ty1), (xa1 + DX, ty1 - D), (xa1 + DX, ty0 - D)])
        z = clip((X + 0.5 - xa1) / DX)
        alt = clip((ty0 - D * z - Y) / max(1, ty0 - ty1))                              # 0 embaixo .. 1 em cima
        c.r(face, clip(0.26 + 0.12 * alt + 0.06 * (veio - 0.5)), CARVALHO)
        c.m(face & (alt > 0.86), "#7c5834", 0.6)
        run = passadeira(face, z, Y * 0.0 + alt * 10, 0.0, 0.32)
        c.m(run & (alt < 0.86) & (alt > 0.8), "#140404", 0.35)
        rod = face & (z > 0.22) & (z < 0.84) & (np.abs(Y - (ty0 - D * z) + 1.3) < 0.75)
        c.m(rod, "#e6c066")
        c.m(np.roll(rod, 1, 0) & face, "#775018", 0.9)
        for zz in (0.22, 0.84):
            px_, py_ = em_z(xa1, ty0, zz)
            c.p(px_, py_ - 1.3, "#fff0b8")
            c.p(px_, py_ - 0.3, "#4e320e")
    # Face da frente: bocel de carvalho, limão de pedra lavrada seguindo os degraus e a cantaria de arenito.
    perfil = [(12, CHAO_F)]
    for (xa, xb, ty, _k) in DEGRAUS[1:]:
        perfil += [(xa, ty), (xb, ty)]
    perfil += [(W + 12, CHAO_F)]
    frente = poly(perfil) & (Y > 0)
    dd = Y - FRENTE[None, :]                                                           # distância abaixo da beira
    bocel = frente & (dd >= 0) & (dd < 3)
    limao = frente & (dd >= 3) & (dd < 11)
    cant = frente & (dd >= 11)
    c.r(bocel, clip(0.56 + 0.32 * (dd < 1) - 0.3 * (dd >= 2) + 0.1 * (veio - 0.5)), CARVALHO)
    perfil_l = np.select([dd < 4, dd < 6, dd < 8, dd < 9, dd < 10], [0.82, 0.3, 0.68, 0.52, 0.22], 0.4)
    c.r(limao, clip(perfil_l + 0.08 * (nf - 0.5) + 0.05 * (ruido(70, 1.2) - 0.5)), ARENITO)
    c.m(limao & (dd >= 6) & (dd < 8) & ((X.astype(np.int32) % 6) == 0), "#2e2218", 0.5)            # contas do toro
    curso = np.floor((CHAO_F - 6 - Y) / 11)
    fy = (CHAO_F - 6 - Y) - curso * 11
    desl = hash2(curso, 0, 71) * 26
    blk = np.floor((X + desl) / 27)
    fx = (X + desl) - blk * 27
    hb = hash2(blk, curso, 72)
    jt = (fy > 10) | (fx < 1)
    tom = 0.46 + 0.18 * (hb - 0.5) + 0.07 * (nf - 0.5)
    tom += 0.1 * (fy > 8.6) * (fy <= 10) + 0.06 * (fx < 2.4) - 0.1 * (fx > 25) - 0.08 * (fy < 1.4)   # quinas chanfradas
    tom += 0.035 * ((np.floor(Y + 0.3 * X + hb * 9) % 3) == 0) * (fx > 2) * (fx < 25)              # marcas do cinzel
    tom -= 0.24 * np.clip((13 - dd) / 3, 0, 1) * (dd >= 11)                                       # sombra do limão
    c.r(cant, clip(tom), ARENITO)
    c.m(cant & jt, "#1a130c", 0.85)
    lasca = cant & (ruido(73, 2.2) > 0.8) & ~jt
    c.m(lasca, "#987a58", 0.3)
    c.m(np.roll(lasca, 1, 0) & cant & ~lasca, "#1e1610", 0.4)
    umido = cant & (Y > CHAO_F - 18 + 8 * fbm(74, 10))
    c.m(umido, "#141a10", 0.3)
    musgo = cant & (Y > CHAO_F - 24) & (fbm(75, 6) > 0.6) & jt
    c.r(musgo | (cant & (Y > CHAO_F - 12) & (ruido(76, 1.5) > 0.72)), clip(0.4 + 0.3 * ruido(77, 1.1)), FOLHA)
    emb = frente & (Y >= CHAO_F - 6)
    c.r(emb, clip(0.42 + 0.34 * (Y == CHAO_F - 6) + 0.14 * (Y == CHAO_F - 5) + 0.05 * (nf - 0.5)), PEDRA)  # embasamento
    c.m(emb & ((((X + 7) % 41) < 1)), "#141210", 0.8)
    g = np.random.default_rng(78)
    for _ in range(9):
        x, y = g.uniform(30, W - 10), g.uniform(250, CHAO_F - 10)
        pts = [(x, y)]
        for _k in range(int(g.integers(3, 7))):
            x += g.uniform(-2.5, 2.5)
            y += g.uniform(1.5, 3.5)
            pts.append((x, y))
        c.m(traco(pts) & cant, "#120c08", 0.55)
    # Grelha de ventilação de ferro sob o nível III.
    gx0, gy0 = 314, 300
    c.r(rect(gx0 - 2, gy0 - 2, gx0 + 24, gy0 + 13), clip(0.62 + 0.15 * (Y < gy0) - 0.2 * (Y > gy0 + 11)), PEDRA)
    c.m(rect(gx0, gy0, gx0 + 22, gy0 + 11), "#050404")
    for xg in range(gx0 + 1, gx0 + 22, 3):
        c.r(rect(xg, gy0, xg + 1.5, gy0 + 11), clip(0.55 + 0.25 * (X == xg)), FERRO)
    c.r(rect(gx0, gy0 + 5, gx0 + 22, gy0 + 6.5), 0.5, FERRO)
    c.m(rect(gx0, gy0 + 11, gx0 + 22, gy0 + 12) & (ruido(79, 1) > 0.4), "#5a3a1a", 0.6)  # ferrugem escorrida
    # Porta em arco do vão de baixo (sob o nível IV): aduelas, tábuas, dobradiças de ferro em voluta, argola.
    pcx, pry, prr = 452, 298, 19
    d_ = np.hypot(X + 0.5 - pcx, Y + 0.5 - pry)
    ang = np.arctan2(Y + 0.5 - pry, X + 0.5 - pcx)
    vao_p = ((Y < pry) & (d_ <= prr)) | ((Y >= pry) & (np.abs(X + 0.5 - pcx) <= prr) & (Y < CHAO_F - 1))
    anel = ((Y < pry) & (d_ > prr) & (d_ <= prr + 6)) | ((Y >= pry) & (np.abs(X + 0.5 - pcx) > prr) & (np.abs(X + 0.5 - pcx) <= prr + 5) & (Y < CHAO_F - 4))
    adu = np.where(Y < pry, np.floor((ang + math.pi) / (math.pi / 9)), 30 + np.floor((Y - pry) / 9))
    jta = np.where(Y < pry, np.abs((ang + math.pi) % (math.pi / 9)) < 0.05, ((Y - pry) % 9) < 1)
    c.r(anel, clip(0.6 + 0.16 * (hash2(adu, X > pcx, 80) - 0.5) + 0.1 * (X < pcx) - 0.3 * jta), PEDRA)
    c.r(anel & (Y < pry) & (np.abs(X + 0.5 - pcx) < 3), clip(0.75 - 0.2 * (X > pcx + 1)), PEDRA)    # fecho
    reb = vao_p & ~(((Y < pry) & (d_ <= prr - 2)) | ((Y >= pry) & (np.abs(X + 0.5 - pcx) <= prr - 2)))
    c.r(reb, 0.12 + 0.0 * Y, PEDRA)
    folha = vao_p & ~reb
    tab = np.floor((X - pcx + prr) / 6)
    c.r(folha, clip(0.36 + 0.14 * (hash2(tab, 0, 81) - 0.5) + 0.1 * (veio - 0.5) - 0.12 * (((X - pcx + prr) % 6) > 4.5)), MOGNO)
    c.m(folha & (((X - pcx + prr) % 6) < 0.8), "#0a0402", 0.85)
    for yd in (pry + 6, CHAO_F - 14):
        dob = folha & (np.abs(Y - yd) < 1.3) & (X < pcx + 8)
        c.r(dob, clip(0.4 + 0.3 * (Y < yd)), FERRO)
        c.m(elip(pcx + 9, yd, 2.2, 2.2) & ~elip(pcx + 9, yd, 1.0, 1.0) & folha & (X > pcx + 8), "#2a2a32")
        for xr in range(pcx - 15, pcx + 7, 5):
            rebite(c, xr, yd - 0.5, FERRO)
    c.m(elip(pcx + 12, pry + 18, 3, 3) & ~elip(pcx + 12, pry + 18, 1.8, 1.8), "#7a5a2a")     # argola
    c.p(pcx + 12, pry + 13, "#e6c066")
    c.r(rect(pcx + 10.5, pry + 23, pcx + 13.5, pry + 28), 0.5, LATAO)
    c.p(pcx + 12, pry + 25, "#000000")
    c.r(rect(pcx - prr - 3, CHAO_F - 2, pcx + prr + 3, CHAO_F), 0.6, PEDRA)          # soleira
    # Nicho da lenha (sob o nível V): arco, fundo escuro e as toras empilhadas com casca, anéis e rachas.
    ncx, nry, nrr = 590, 306, 30
    d_ = np.hypot(X + 0.5 - ncx, Y + 0.5 - nry)
    ang = np.arctan2(Y + 0.5 - nry, X + 0.5 - ncx)
    vao_n = ((Y < nry) & (d_ <= nrr)) | ((Y >= nry) & (np.abs(X + 0.5 - ncx) <= nrr) & (Y < CHAO_F - 3))
    anel = ((Y < nry) & (d_ > nrr) & (d_ <= nrr + 6)) | ((Y >= nry) & (np.abs(X + 0.5 - ncx) > nrr) & (np.abs(X + 0.5 - ncx) <= nrr + 5) & (Y < CHAO_F - 4))
    adu = np.where(Y < nry, np.floor((ang + math.pi) / (math.pi / 11)), 30 + np.floor((Y - nry) / 9))
    jta = np.where(Y < nry, np.abs((ang + math.pi) % (math.pi / 11)) < 0.04, ((Y - nry) % 9) < 1)
    c.r(anel, clip(0.6 + 0.16 * (hash2(adu, X > ncx, 82) - 0.5) + 0.1 * (X < ncx) - 0.3 * jta), PEDRA)
    c.r(vao_n, clip(0.08 + 0.1 * np.clip((Y - nry + nrr) / 80, 0, 1)), PEDRA)
    c.r(rect(ncx - nrr - 2, CHAO_F - 4, ncx + nrr + 2, CHAO_F), clip(0.55 + 0.25 * (Y == CHAO_F - 4)), PEDRA)
    g = np.random.default_rng(83)
    y = CHAO_F - 9.5
    fila = 0
    while y > nry - nrr + 6:
        meia = math.sqrt(max(0.0, nrr ** 2 - max(0.0, nry - y) ** 2)) - 6
        x = ncx - meia + (5 if fila % 2 else 0)
        while x <= ncx + meia:
            r = 4.6 + g.random() * 1.4
            cx_, cy_ = x + g.normal(0, 0.5), y + g.normal(0, 0.4)
            dd2 = np.hypot(X + 0.5 - cx_, (Y + 0.5 - cy_) * 1.08)
            tora = (dd2 <= r) & vao_n
            if tora.any():
                casca = tora & (dd2 > r - 1.2)
                miolo = tora & ~casca
                aneis = 0.5 + 0.14 * np.sin(dd2 * 2.6 + g.random() * 6) - 0.2 * (dd2 / r) + 0.12 * (Y < cy_)
                c.r(miolo, clip(aneis), LENHA)
                c.r(casca, clip(0.25 + 0.2 * (Y < cy_) + 0.1 * ruido(84, 1)), MADEIRA)
                a = g.random() * 6.28
                c.m(traco([(cx_, cy_), (cx_ + math.cos(a) * r * 0.85, cy_ + math.sin(a) * r * 0.85)]) & miolo, "#2a1a0c", 0.8)
                c.p(cx_, cy_, "#5a3a1c")
            x += 2 * 4.9 + 0.3
        y -= 8.6
        fila += 1
    # Hera subindo pela cantaria sob o nível II.
    g = np.random.default_rng(85)
    for ramo in range(5):
        x, y = 168 + ramo * 11, CHAO_F - 2
        ang_ = -math.pi / 2 + g.normal(0, 0.3)
        for k in range(40 + ramo * 6):
            ang_ += g.normal(0, 0.25) + 0.02 * math.sin(k * 0.3)
            nx_, ny_ = x + math.cos(ang_) * 1.2, y + math.sin(ang_) * 1.2
            if ny_ < 300 - ramo * 6:
                break
            c.m(traco([(x, y), (nx_, ny_)]) & cant, "#2a3a1e")
            x, y = nx_, ny_
            if k % 3 == 0:
                lado = 1 if (k // 3) % 2 else -1
                c.r(elip(x + lado * 2, y, 1.9, 1.4) & frente, clip(0.4 + 0.35 * g.random() + 0.15 * (Y < y)), FOLHA)
    return c, ty_tampo


def piso() -> Camada:
    """Piso de ladrilhos do saguão (terracota e creme em xadrez, vistos em oblíquo), com o rejunte e o desgaste."""
    c = Camada()
    m = Y >= CHAO_F - D
    z = (CHAO_F - Y) / D
    u = X - DX * z
    lu, lz = np.floor(u / 12), np.floor(z * D / 6)
    xad = ((lu + lz) % 2) == 0
    hb = hash2(lu, lz, 91)
    junta = ((u % 12) < 1) | (((z * D) % 6) < 0.8)
    c.r(m & xad, clip(0.3 + 0.14 * (hb - 0.5) + 0.06 * ruido(92, 2)), TERRA)
    c.r(m & ~xad, clip(0.32 + 0.14 * (hb - 0.5) + 0.06 * ruido(92, 2)), LINHO)
    c.m(m & junta, "#1a120c", 0.8)
    c.m(m & (Y < CHAO_F - D + 3), "#000000", 0.35)
    return c


# ─────────────────────────────── Os objetos de cada nível ───────────────────────────────
def roda(c: Camada, cx, cy, r, raios=12, fase=0.1, tom=0.0, aro_cor=None, pneu=FERRO, cubo=LATAO) -> None:
    """Roda de madeira: pneu (aro de ferro ou borracha), cambota de madeira com emendas, raios torneados e cubo de
    latão; o lado de cima e da direita mais claro."""
    aro_cor = CARVALHO if aro_cor is None else aro_cor
    d = np.hypot(X + 0.5 - cx, Y + 0.5 - cy)
    ang = np.arctan2(Y + 0.5 - cy, X + 0.5 - cx)
    luz = np.cos(ang + 2.3)                                                            # luz de cima e da direita
    e_p = max(1.2, r * 0.1)
    e_a = max(1.2, r * 0.11)
    pn = (d <= r) & (d > r - e_p)
    ar = (d <= r - e_p) & (d > r - e_p - e_a)
    c.r(pn, clip(0.34 + 0.22 * luz + 0.15 * (d > r - 0.6) + tom), pneu)
    c.r(ar, clip(0.5 + 0.22 * luz + tom - 0.12 * (d < r - e_p - e_a + 0.7)), aro_cor)
    c.m(ar & (np.abs(((ang + 3.2) % (math.pi / 3))) < 0.06), "#140c06", 0.7)
    ri = r - e_p - e_a
    for k in range(raios):
        a = fase + k * 2 * math.pi / raios
        p0 = (cx + math.cos(a) * r * 0.16, cy + math.sin(a) * r * 0.16)
        p1 = (cx + math.cos(a) * ri, cy + math.sin(a) * ri)
        if r >= 10:
            tubo(c, [p0, p1], 0.75, aro_cor, base=tom - 0.05)
        else:
            c.m(traco([p0, p1]), "#4a321e" if tom > -0.1 else "#2a1a0e")
    esfera(c, cx, cy, max(1.6, r * 0.16), cubo)
    c.p(cx - 0.5, cy - 0.5, "#fff0b8")


def corrimao() -> tuple[Camada, Camada]:
    """Nível II: o corrimão de mogno na parede com as mãos de ferro (roseta de latão, braço em voluta e sela) e a
    balaustrada da frente: pilar de arranque torneado com a voluta, o corrimão correndo a beira do patamar e subindo o
    lance até o nível III, e os balaústres de ferro torcido com o nó no meio. Devolve (parede, frente)."""
    tras, c = Camada(), Camada()
    yb1 = PAT_Y[1] - D
    yb2 = PAT_Y[2] - D
    xr = PAT_R[1] + DX
    xl2 = PAT_L[2] + DX
    alt = 24
    x_ini = PAT_L[1] + 34
    trilho = [(x_ini, yb1 - alt), (xr, yb1 - alt), (xl2, yb2 - alt), (xl2 + 12, yb2 - alt)]
    for (bx, k) in ((x_ini + 10, 0), (x_ini + 38, 0), (xr - 4, 0), ((xr + xl2) / 2, 1), (xl2 + 8, 2)):
        ry = yb1 - alt if k == 0 else (yb2 - alt if k == 2 else (yb1 + yb2) / 2 - alt)
        tras.r(elip(bx, ry + 8, 2.0, 2.6), clip(0.55 + 0.3 * (Y < ry + 7.5) - 0.2 * (X > bx + 1)), LATAO)
        tubo(tras, [(bx, ry + 8), (bx - 1.8, ry + 6), (bx - 1.2, ry + 3), (bx, ry + 1.8)], 0.8, FERRO)
        tras.m(elip(bx + 1.8, ry + 5.2, 1.2, 1.2) & ~elip(bx + 1.8, ry + 5.2, 0.4, 0.4), "#2a2a32")
        tras.r(rect(bx - 2, ry + 1, bx + 2, ry + 2.2), 0.5, FERRO)
    tubo(tras, trilho, 2.1, MOGNO, luz=(-0.3, -0.95))
    tras.m(traco([(x_ini, yb1 - alt - 1.2), (xr, yb1 - alt - 1.2)]), "#c88a58", 0.45)
    tras.m(elip(x_ini, yb1 - alt + 0.6, 2.8, 2.8) & ~elip(x_ini, yb1 - alt + 0.6, 1.3, 1.3), "#4e2616")   # voluta
    esfera(tras, x_ini, yb1 - alt + 0.6, 1.3, MOGNO)
    tubo(tras, [(xl2 + 12, yb2 - alt), (xl2 + 14, yb2 - alt + 3), (xl2 + 14, yb2 - alt + 6)], 1.8, MOGNO)
    tras.contornar("#0a0604", 0.45)
    # Balaustrada da frente.
    ty1, ty2 = PAT_Y[1], PAT_Y[2]
    zf = 0.1
    h = 34
    p_ini = em_z(PAT_L[1] + 52, ty1, zf)
    p_vir = em_z(PAT_R[1] - 4, ty1, zf)
    p_fim = em_z(PAT_L[2] + 5, ty2, zf)

    def pilar(px_, py_, grande):
        lb = 3.4 if grande else 2.6
        c.r(rect(px_ - lb, py_ - 11, px_ + lb, py_ + 0.5),
            clip(0.5 + 0.3 * (X < px_ - lb + 1.5) - 0.25 * (X > px_ + lb - 1.5) + 0.25 * (Y < py_ - 10)), MOGNO)
        c.m(rect(px_ - lb, py_ - 7, px_ + lb, py_ - 6), "#24100a", 0.7)
        c.m(rect(px_ - lb + 1, py_ - 9.5, px_ + lb - 1, py_ - 8), "#b87048", 0.3)
        tubo(c, [(px_, py_ - 11), (px_, py_ - h + 5)], 1.9 if grande else 1.5, MOGNO, r1=1.3)
        for yy in (py_ - 16, py_ - 24):
            esfera(c, px_, yy, 2.4 if grande else 1.9, MOGNO, ry=1.2)
        c.r(rect(px_ - lb + 0.4, py_ - h + 1, px_ + lb - 0.4, py_ - h + 5), clip(0.6 + 0.25 * (Y < py_ - h + 2)), MOGNO)
        esfera(c, px_, py_ - h - 1, 2.8 if grande else 2.2, LATAO if grande else MOGNO)

    a0 = (p_ini[0], p_ini[1] - h + 2)
    a1 = (p_vir[0], p_vir[1] - h + 2)
    a2 = (p_fim[0] - 1, p_fim[1] - h + 2)

    def balaustre(bx, by, ytop):
        bal = rect(bx - 0.7, ytop, bx + 0.9, by)
        c.r(bal, clip(0.32 + 0.45 * (((Y + bx * 0.5) % 3) < 1.2)), FERRO)
        meio = (ytop + by) / 2
        c.m(elip(bx + 0.1, meio, 1.8, 2.8) & ~elip(bx + 0.1, meio, 0.7, 1.5), "#2a2a32")
        c.p(bx - 1, meio - 1, "#60606c")
        c.r(rect(bx - 1.4, by - 1.2, bx + 1.6, by + 0.3), 0.45, FERRO)

    for xb_ in np.arange(p_ini[0] + 6, p_vir[0] - 2, 6.5):
        balaustre(xb_, p_ini[1], a0[1] + 2)
    for j in range(3):
        for dxs in (2.5, 6.5):
            bx, by = em_z(PAT_R[1] + 9 * j + dxs, PAT_Y[1] - 9 * (j + 1), zf)
            tt = (bx - a1[0]) / (a2[0] - a1[0])
            balaustre(bx, by, a1[1] + (a2[1] - a1[1]) * tt + 2)
    pilar(*p_vir, False)
    pilar(*p_fim, False)
    tubo(c, [(a0[0] - 3, a0[1] + 0.5), a0, a1, a2, (a2[0] + 2.5, a2[1] - 0.6)], 2.2, MOGNO, luz=(-0.2, -0.98))
    c.m(traco([(a0[0], a0[1] - 1.6), (a1[0], a1[1] - 1.6), (a2[0], a2[1] - 1.6)]), "#c88a58", 0.6)
    pilar(*p_ini, True)
    c.m(elip(p_ini[0] - 4, a0[1] + 1, 3.2, 3.0) & ~elip(p_ini[0] - 4, a0[1] + 1, 1.5, 1.3), "#4e2616")   # voluta
    c.contornar("#0a0604", 0.5)
    return tras, c


def local(ox, oy, s, lado=(0.0, 0.0)):
    """Conversor de coordenadas de objeto virado para a esquerda: u para a frente (tela, esquerda), v para cima."""
    def P(u, v, longe=0.0):
        return (ox - u * s + lado[0] * longe, oy - v * s + lado[1] * longe)
    return P


def bota(c: Camada, x0, yb, s=1.0, tom=0.0, cadarco_solto=False) -> None:
    """Botinha de corrida virada para a esquerda: sola de borracha com cravos, cano de couro vermelho com o colarinho
    acolchoado e a lingueta, biqueira e contraforte de couro claro costurados, ilhoses de latão e o cadarço cruzado."""
    P = local(x0, yb, s)
    U = (x0 - X) / s
    V = (yb - Y) / s
    sola = poly([P(0.4, 0), P(0, 2.6), P(24, 2.6), P(26.5, 2), P(27, 0.8), P(25.5, 0)])
    cano = poly([P(0.4, 2.4), P(-0.6, 8), P(0, 13.5), P(1, 16.5), P(3, 17.4), P(9, 17.2), P(10.5, 15.2), P(13, 11.4),
                 P(17, 8.8), P(21.5, 7.2), P(24.6, 5.6), P(26.2, 2.6)])
    lingua = poly([P(8.2, 16), P(9, 20.5), P(11.8, 20.2), P(12.8, 18.4), P(11.2, 14.6)])
    vy = V / 17.4
    luz = np.clip(0.5 - (U - 13) / 30, 0, 1)                                           # a luz vem da direita (o calcanhar)
    VERM = rampa(["#1e0606", "#3a0c0a", "#5c1410", "#801e16", "#a02a1e", "#c03c2a", "#dc5a40"])
    c.r(lingua, clip(0.55 + 0.25 * (V > 19) - 0.15 * (U > 11.5) + tom), LINHO)
    c.r(cano, clip(0.34 + 0.34 * vy + 0.2 * luz - 0.16 * (U < 1.2) + tom), VERM, pont=0.5)
    big = cano & (U > 18.5)
    c.r(big, clip(0.42 + 0.3 * vy + 0.12 * (V > 5.5) + 0.1 * luz + tom), LINHO)
    contra = cano & (U < 7) & (V < 10)
    c.r(contra, clip(0.45 + 0.3 * vy + 0.15 * luz + tom), LINHO)
    c.m(cano & (np.abs(U - 18.5) < 0.6) & (V < 9), "#5c1410", 0.8)
    c.m(cano & (np.abs(U - 7) < 0.6) & (V < 10), "#5c1410", 0.7)
    c.m(cano & (np.abs(U - 19.6) < 0.4) & (V < 8) & ((Y.astype(np.int32) % 2) == 0), "#928e7e", 0.8)   # pesponto
    col = cano & (V > 15.4) & (U < 10)
    c.r(col, clip(0.6 + 0.25 * (V > 16.5) + tom), LINHO)
    c.r(sola, clip(0.62 + 0.25 * (V > 1.6) - 0.22 * (V < 0.6) + tom), BORRACHA)
    c.m(sola & (np.abs(V - 1.5) < 0.5) & ((X.astype(np.int32) % 2) == 0), "#5e5646", 0.6)
    for du in (13, 16, 19, 22):
        q = P(du, 0)
        c.p(q[0], yb + 0.6, "#1d1d24")
        c.p(q[0], yb + 1.3, "#60606c")
    A = [P(10.6 + 1.7 * i, 16.0 - 1.75 * i) for i in range(5)]                         # ilhoses de cima
    B = [P(12.4 + 1.7 * i, 13.0 - 1.45 * i) for i in range(5)]                         # ilhoses de baixo
    c.m(traco([A[0], A[-1]], 2) & cano, "#3a0c0a", 0.6)                                # a fenda do peito do pé
    for i in range(5):
        c.m(traco([A[i], B[i]], 2), "#f4f0e4")
        if i < 4:
            c.m(traco([A[i], B[i + 1]]), "#b8b29c", 0.8)
    for q in A + B:
        c.p(q[0], q[1], "#e6c066")
    lx, ly = A[0]
    c.m(elip(lx + 2.5, ly - 1.5, 2.6, 1.5) & ~elip(lx + 2.5, ly - 1.5, 1.2, 0.5), "#f4f0e4")
    c.m(elip(lx - 2.5, ly - 2, 2.4, 1.5) & ~elip(lx - 2.5, ly - 2, 1.1, 0.5), "#dcd6c0")
    if cadarco_solto:
        c.m(traco([(lx, ly), (lx + 3, ly + 6), (lx + 5, ly + 12), (lx + 3, yb + 1), (lx - 4, yb + 2.5), (lx - 9, yb + 2)]), "#f4f0e4")
        c.p(lx - 9, yb + 2, "#a89a80")
    q = P(-0.4, 17.4)
    c.m(elip(q[0], q[1], 1.3, 2.2) & ~elip(q[0], q[1], 0.3, 1.0), "#5c1410")


def sapatos() -> Camada:
    """Nível I: o par de botinhas de corrida, a de trás um passo adiante (como quem vai sair correndo), e a ponta do
    cadarço solto da da frente caída no tapete."""
    c = Camada()
    ty = PAT_Y[0]
    hx, hy = em_z(PAT_R[0] - 2, ty, 0.92)
    bota(c, hx, hy, 1.5, tom=-0.12)
    hx, hy = em_z(PAT_R[0] - 9, ty, 0.12)
    bota(c, hx, hy, 1.5, cadarco_solto=True)
    c.contornar("#0a0604", 0.55)
    return c


def andador() -> Camada:
    """Nível III: o andador de freixo virado para a esquerda: dois quadros (pés de trás com ponteira de borracha, pés
    da frente com rodinhas de madeira), travessas com pinos de latão, manoplas de couro costurado e as travessas da
    frente ligando os dois lados, com uma cestinha de vime pendurada."""
    c = Camada()
    ty = PAT_Y[2]
    s = 1.35
    lx, ly = DX * 0.5, -D * 0.5
    ox, oy = em_z(PAT_R[2] - 8, ty, 0.28)

    def quadro(dx, dy, tom):
        P = local(ox + dx, oy + dy, s)
        tubo(c, [P(0, 1), P(-2, 22)], 1.8, FREIXO, base=tom)
        tubo(c, [P(27, 5), P(25, 22)], 1.8, FREIXO, base=tom)
        tubo(c, [P(1.2, 9), P(25.6, 9)], 1.2, FREIXO, base=tom - 0.04)
        tubo(c, [P(1.0, 15.5), P(25.8, 15.5)], 0.9, FREIXO, base=tom - 0.08)
        tubo(c, [P(-1.5, 22.5), P(21, 22.5), P(24, 21.5), P(25.4, 19)], 1.8, FREIXO, base=tom)
        mg = tubo(c, [P(1.5, 22.6), P(13, 22.6)], 2.3, COURO, base=tom + 0.06)
        q0 = P(1.5, 0)[0]
        c.m(mg & ((((q0 - X) * 0.9 + (Y * 0.5)) % 2.2) < 0.7), "#1e0c06", 0.7)
        for uu in (1.5, 13):
            q = P(uu, 22.6)
            c.r(rect(q[0] - 0.6, q[1] - 2.6, q[0] + 0.6, q[1] + 2.6), 0.6 + tom, LATAO)
        q = P(0, 0)
        c.r(rect(q[0] - 1.6, q[1] - 2.6, q[0] + 1.6, q[1] + 0.6), clip(0.3 + 0.15 * (X > q[0]) + tom), FERRO)
        for uu in (0.6, 26.4):
            q = P(uu, 12)
            c.r(rect(q[0] - 1.3, q[1] - 1.3, q[0] + 1.3, q[1] + 1.3), 0.6 + tom, LATAO)
        tubo(c, [P(26.7, 6), P(27.7, 3.5)], 0.8, FERRO)
        q = P(27.8, 3.8)
        roda(c, q[0], q[1], 3.8 * s, raios=6, tom=tom, pneu=BORRACHA)

    quadro(lx, ly, -0.08)
    P = local(ox, oy, s)
    for hh in (9, 20.5):
        q = P(25.6 - 0.1 * hh, hh)
        tubo(c, [q, (q[0] + lx, q[1] + ly)], 1.1, FREIXO, base=-0.06)
    q = P(25.6, 20.5)
    ces = poly([(q[0] - 2, q[1] + 1), (q[0] - 2 + lx, q[1] + 1 + ly), (q[0] - 2 + lx, q[1] + 9 + ly), (q[0] - 2, q[1] + 9)])
    trama = (((np.floor((X + Y) / 1.5)) % 2) == 0) ^ (((np.floor((X - Y) / 1.5)) % 2) == 0)
    c.r(ces, clip(0.45 + 0.2 * trama - 0.15 * (Y > q[1] + 7)), VIME)
    c.m(ces & (((Y - q[1]) % 3) < 1), "#56401c", 0.5)
    c.m(elip(q[0] - 2 + lx * 0.5, q[1] + 1 + ly * 0.5, 2.2, 3.6) & ~elip(q[0] - 2 + lx * 0.5, q[1] + 1 + ly * 0.5, 1.2, 2.6), "#745a28", 0.8)
    quadro(0, 0, 0.08)
    c.contornar("#0a0604", 0.5)
    return c


def trama() -> np.ndarray:
    return (((np.floor((X + Y) / 1.5)) % 2) == 0) ^ (((np.floor((X - Y) / 1.5)) % 2) == 0)


def cadeira_iv() -> Camada:
    """Nível IV: a cadeira de rodas de madeira e vime que a criança toca sozinha, virada para a esquerda: rodas grandes
    atrás com raios torneados e o aro de impulsão de ferro, assento e encosto de palhinha trançada com a moldura de
    mogno, braços com pilarete torneado, rodízio na frente, o apoio das pernas e a pedaleira."""
    c = Camada()
    ty = PAT_Y[3]
    s = 1.16
    lx, ly = DX * 0.62, -D * 0.62
    ox, oy = em_z(PAT_R[3] - 16, ty, 0.2)
    P = local(ox, oy, s, (lx, ly))
    tr = trama()

    def lado(f, tom):
        tubo(c, [P(-5, 18, f), P(28, 18, f)], 1.3, MOGNO, base=tom)
        tubo(c, [P(-4, 18, f), P(-10, 44, f)], 1.4, MOGNO, base=tom + 0.04)
        tubo(c, [P(27, 18, f), P(30, 9, f)], 1.2, MOGNO, base=tom)
        tubo(c, [P(30, 9, f), P(31.5, 4.6, f)], 0.8, FERRO)
        q = P(32, 4.2, f)
        roda(c, q[0], q[1], 4.2 * s, raios=6, tom=tom)
        tubo(c, [P(-4, 28, f), P(22, 28, f), P(24.5, 26.5, f)], 1.35, MOGNO, base=tom + 0.06)
        tubo(c, [P(22, 27, f), P(22, 18, f)], 1.0, MOGNO, base=tom)
        q = P(22, 22.5, f)
        esfera(c, q[0], q[1], 1.7, MOGNO, ry=1.0)

    q = P(0, 16, 1)
    roda(c, q[0], q[1], 16 * s, raios=14, tom=-0.18)
    lado(1, -0.14)
    ass = poly([P(-5, 17.6), P(28, 17.6), P(28, 17.6, 1), P(-5, 17.6, 1)])
    c.r(ass, clip(0.5 + 0.18 * tr - 0.12 * clip((P(0, 17.6)[1] - Y) / -ly)), VIME)
    c.m(ass & (ruido(111, 1) > 0.82), "#3a2a12", 0.4)
    enc = poly([P(-4.5, 18), P(-10.5, 44), P(-10.5, 44, 1), P(-4.5, 18, 1)])
    c.r(enc, clip(0.42 + 0.2 * tr + 0.1 * clip((Y - P(0, 44)[1]) / 40)), VIME)
    c.m(enc & (((Y - oy) % 8) < 1), "#56401c", 0.55)
    tubo(c, [P(-10.5, 44.5), P(-10.5, 44.5, 1)], 1.7, MOGNO, base=0.05)
    tubo(c, [P(-7, 31), P(-7, 31, 1)], 0.9, MOGNO, base=-0.05)
    tubo(c, [P(28, 17), P(36, 8)], 1.0, MOGNO)
    tubo(c, [P(28, 17, 1), P(36, 8, 1)], 0.9, MOGNO, base=-0.12)
    ped = poly([P(34, 8), P(42, 8), P(42, 8, 0.8), P(34, 8, 0.8)])
    c.r(ped, clip(0.48 + 0.15 * trama()), CARVALHO)
    q0, q1 = P(42, 8), P(34, 6)
    c.r(rect(q0[0], q0[1], q1[0], q1[1]), 0.32, CARVALHO)
    lado(0, 0.0)
    q = P(0, 16)
    rr = 16 * s
    roda(c, q[0], q[1], rr, raios=14, tom=0.0)
    aro = np.abs(np.hypot(X + 0.5 - q[0] + 0.8, Y + 0.5 - q[1] - 1.2) - (rr - 3.6)) < 0.8
    c.r(aro, clip(0.5 + 0.3 * np.cos(np.arctan2(Y - q[1], X - q[0]) + 2.3)), FERRO)
    for k in range(6):
        a = 0.4 + k * math.pi / 3
        c.p(q[0] - 0.8 + math.cos(a) * (rr - 2.8), q[1] + 1.2 + math.sin(a) * (rr - 2.8), "#60606c")
    c.contornar("#0a0604", 0.5)
    return c


def cadeira_v() -> Camada:
    """Nível V: a cadeira de encosto alto, para ser empurrada, virada para a esquerda e vista de lado: o encosto
    estofado grosso de couro com vivo e botões, o apoio de cabeça com a aba lateral, o apoio lateral do tronco, as
    manoplas atrás, rodas pequenas, o assento estofado com o cinto e a fivela, braço estofado, a perna elevada com a
    almofada da panturrilha e a pedaleira, e a manta xadrez caída do braço."""
    c = Camada()
    ty = PAT_Y[4]
    s = 1.2
    lx, ly = DX * 0.62, -D * 0.62
    ox, oy = em_z(610, ty, 0.2)
    P = local(ox, oy, s, (lx, ly))
    COURO_V = rampa(["#140806", "#2a100c", "#441a14", "#5e261c", "#7a3426", "#964632", "#b05c42", "#c87456"])
    U = (ox - X) / s
    V = (oy - Y) / s

    def armacao(f, tom):
        tubo(c, [P(-4, 15, f), P(30, 15, f)], 1.2, MADEIRA, base=tom + 0.1)
        tubo(c, [P(28, 15, f), P(30, 8, f)], 1.0, MADEIRA, base=tom + 0.1)
        tubo(c, [P(30, 8, f), P(31.5, 4.5, f)], 0.7, FERRO)
        q = P(32, 4, f)
        roda(c, q[0], q[1], 4 * s, raios=6, tom=tom)
        tubo(c, [P(1, 15, f), P(0, 8.5, f)], 1.0, MADEIRA, base=tom + 0.1)
        q = P(0, 8.5, f)
        roda(c, q[0], q[1], 8.5 * s, raios=8, tom=tom, aro_cor=MADEIRA)
        tubo(c, [P(29, 14, f), P(42, 18, f)], 1.1, MADEIRA, base=tom + 0.1)
        tubo(c, [P(-9, 55, f), P(-17, 57, f), P(-19, 54, f)], 1.1, MADEIRA, base=tom + 0.12)
        for k in range(4):
            q = P(-13.5 - k * 1.4, 56.4, f)
            c.r(rect(q[0] - 0.7, q[1] - 2, q[0] + 0.7, q[1] + 2), 0.35 + tom, COURO)

    armacao(1, -0.18)
    # A face da frente do encosto e do assento (de lado a lado), vistas de viés.
    face = poly([P(0, 17), P(-6, 58), P(-6, 58, 1), P(0, 17, 1)])
    c.r(face, clip(0.42 + 0.12 * clip((oy - Y) / 70) + 0.08 * ruido(120, 1.4)), COURO_V)
    cap_u = X + 0.15 * Y
    bot = face & (np.abs((cap_u % 5) - 2.5) < 0.6) & (np.abs((Y % 6) - 3) < 0.6)
    c.m(bot, "#1e0c06")
    ass = poly([P(-1, 17), P(30, 17), P(30, 17, 1), P(-1, 17, 1)])
    c.r(ass, clip(0.48 + 0.16 * clip((P(0, 17)[1] - Y) / 13)), COURO_V)
    for (tu, tz) in ((6, 0.3), (14, 0.3), (22, 0.3), (10, 0.7), (18, 0.7)):
        q = P(tu, 17, tz)
        c.p(q[0], q[1], "#1e0c06")
    c.m(traco([P(12, 17.5), P(12, 17.5, 1)], 2), "#22160c")
    q = P(12, 17.5, 0.45)
    c.r(rect(q[0] - 1.6, q[1] - 1.2, q[0] + 1.6, q[1] + 1.4), 0.75, LATAO)
    c.m(rect(q[0] - 0.6, q[1] - 0.4, q[0] + 0.6, q[1] + 0.6), "#2a1a06")
    # O encosto de perfil: almofadão grosso com o alto arredondado, vivo claro na quina e botões de lado.
    perfil = poly([P(0.5, 15), P(-5.5, 56), P(-7, 60), P(-10, 61.5), P(-13, 60), P(-13.5, 56), P(-7.5, 15)])
    dist = U - (-0.15 * (V - 15))
    c.r(perfil, clip(0.3 + 0.25 * clip((dist + 7) / 7) + 0.18 * (V > 56) + 0.06 * ruido(122, 1.2)), COURO_V, pont=0.6)
    vivo = perfil & ~poly([P(-0.3, 16), P(-6, 55.5), P(-7.4, 59), P(-10, 60.4), P(-12.4, 59.2), P(-12.8, 56), P(-6.8, 16)])
    c.m(vivo, "#c87456", 0.75)
    for vv in range(22, 54, 8):
        q = P(-3.5 - 0.15 * (vv - 15), vv)
        c.p(q[0], q[1], "#1e0c06")
        c.p(q[0] - 1, q[1] + 1, "#b05c42")
    # Aba do apoio de cabeça e o apoio lateral do tronco (almofadas de lado, viradas para nós).
    aba = poly([P(-6, 47), P(1, 49), P(3.5, 54), P(2.5, 60), P(-3, 63.5), P(-7, 62)])
    c.r(aba, clip(0.4 + 0.3 * clip((V - 47) / 16) + 0.15 * clip((U + 6) / 9)), COURO_V)
    c.m(aba & ~np.roll(aba, 1, 0), "#c87456", 0.6)
    q = P(-1, 56)
    c.p(q[0], q[1], "#1e0c06")
    lat = poly([P(-4, 26), P(2, 27), P(3, 32), P(2, 41), P(-5, 42)])
    c.r(lat, clip(0.38 + 0.3 * clip((V - 26) / 16) + 0.12 * clip((U + 4) / 7)), COURO_V)
    c.m(lat & ~np.roll(lat, 1, 0), "#c87456", 0.55)
    # Assento visto de lado (a almofada) e a perna elevada com a panturrilha e a pedaleira.
    alm = poly([P(-2, 15), P(30, 15), P(31, 18), P(-2, 19)])
    c.r(alm, clip(0.35 + 0.3 * (V > 17) + 0.1 * clip(U / 30)), COURO_V)
    armacao(0, 0.0)
    pan = poly([P(31, 17), P(41, 20.5), P(42, 17), P(32, 13.5)])
    c.r(pan, clip(0.4 + 0.3 * (V > 18.5)), COURO_V)
    ped = poly([P(41.5, 22), P(43.5, 22.5), P(44, 13), P(42, 13)])
    c.r(ped, clip(0.4 + 0.25 * (U > 43)), FERRO)
    ped2 = poly([P(42, 13), P(44.5, 13), P(44.5, 13, 0.85), P(42, 13, 0.85)])
    c.r(ped2, 0.45, FERRO)
    tubo(c, [P(1, 25.5), P(24, 25.5)], 2.0, COURO_V, base=0.06)
    tubo(c, [P(22, 24.5), P(22, 16.5)], 0.9, MADEIRA, base=0.1)
    # Manta xadrez caída do braço: dobras, quadradinhos miúdos, a barra ondulada e a franja.
    xm0, xm1 = P(20, 0)[0], P(7, 0)[0]
    ytop = P(0, 26.5)[1]
    ybase = P(0, 9)[1]
    onda = ybase + 2.2 * np.sin((X - xm0) * 0.55)
    manta = (X >= xm0) & (X < xm1) & (Y >= ytop) & (Y < onda)
    dobra = 0.5 + 0.5 * np.sin((X - xm0) * 0.9 + 0.6)
    xadrez = np.where((((np.floor((X - xm0) / 2)) % 2) == 0) ^ (((np.floor((Y - ytop) / 2)) % 2) == 0), 0.0, 0.1)
    c.r(manta, clip(0.28 + 0.3 * dobra + xadrez + 0.12 * (Y < ytop + 2)),
        rampa(["#0e1e14", "#183020", "#22442c", "#2e5a3a", "#3e724a", "#548c5c"]))
    c.m(manta & (((X - xm0) % 5) < 0.8), "#a83028", 0.55)
    c.m(manta & (((Y - ytop) % 5) < 0.8), "#a83028", 0.45)
    c.m(manta & (((X - xm0 + 2) % 5) < 0.5), "#e0c474", 0.3)
    for xf in range(int(xm0), int(xm1)):
        if xf % 2 == 0:
            yb_ = ybase + 2.2 * math.sin((xf - xm0) * 0.55)
            c.m(traco([(xf, yb_), (xf, yb_ + 2)]), "#8a2a22", 0.9)
    c.contornar("#0a0604", 0.5)
    return c


def arandelas(porta: bool = False) -> tuple[Camada, Camada]:
    """As lamparinas de parede sobre os patamares I a IV: roseta de latão, mão de ferro em voluta, depósito de latão,
    queimador, chaminé de vidro com o bojo e a chama; e a lanterna de vela no peitoril da janela (nível V)."""
    c, e = Camada(), Camada()
    for (fx, fy) in ([] if porta else ARANDELAS):
        c.r(elip(fx + 3, fy + 13, 2.4, 3.6), clip(0.55 + 0.3 * (Y < fy + 12) - 0.2 * (X > fx + 4)), LATAO)
        tubo(c, [(fx + 3, fy + 13), (fx + 1.5, fy + 12.5), (fx + 0.2, fy + 10), (fx, fy + 8.5)], 0.8, FERRO)
        c.m(elip(fx + 2, fy + 16.5, 1.4, 1.4) & ~elip(fx + 2, fy + 16.5, 0.5, 0.5), "#2a2a32")
        tubo(c, [(fx + 3, fy + 15), (fx + 2.2, fy + 16)], 0.6, FERRO)
        c.r(elip(fx, fy + 7.5, 2.6, 1.0), 0.4, FERRO)
        esfera(c, fx, fy + 5.5, 2.8, LATAO, ry=2.2)
        c.r(rect(fx - 1.5, fy + 2.5, fx + 1.5, fy + 3.8), clip(0.6 + 0.3 * (X < fx)), LATAO)
        bojo = elip(fx, fy, 2.5, 2.8) | rect(fx - 1, fy - 9, fx + 1.2, fy - 1)
        c.m(bojo, "#d8ecf0", 0.28)
        c.m(bojo & (X < fx - 0.6), "#ffffff", 0.35)
        c.m(rect(fx - 1, fy - 9, fx + 1.2, fy - 8), "#2a2420", 0.7)
        e.m(elip(fx, fy, 0.9, 2.0), "#ff9a3a")
        e.m(elip(fx, fy + 0.4, 0.55, 1.2), "#ffe27a")
        e.p(fx, fy + 0.6, "#ffffff")
    # Lanterna de vela no peitoril (nível V) e a da porta do vão de baixo, presa num braço de ferro.
    lista = [(LUZ_PORTA, LUZ_PORTA[1] + 9, True)] if porta else [(LANTERNA, JAN[3], False)]
    for (fx, fy), base_y, braco in lista:
        if braco:
            tubo(c, [(fx + 1, base_y - 22), (fx + 1, base_y - 25), (fx + 9, base_y - 25), (fx + 9, base_y - 18)], 0.8, FERRO)
            c.r(rect(fx + 8, base_y - 27, fx + 11, base_y - 14), 0.4, FERRO)
            c.m(elip(fx + 5, base_y - 22, 2.2, 2.2) & ~elip(fx + 5, base_y - 22, 1.0, 1.0), "#2a2a32")
        c.r(rect(fx - 5, base_y - 3, fx + 6, base_y), clip(0.45 + 0.2 * (Y == base_y - 3)), FERRO)
        vid = rect(fx - 4, base_y - 14, fx + 5, base_y - 3)
        c.m(vid, "#2a3030", 0.4)
        for xv in (fx - 4, fx, fx + 4):
            c.m(rect(xv, base_y - 14, xv + 1, base_y - 3), "#1d1d24")
        c.m(rect(fx - 3, base_y - 13, fx - 2, base_y - 4), "#e0f0f0", 0.35)
        c.r(poly([(fx - 6, base_y - 14), (fx + 7, base_y - 14), (fx + 2.5, base_y - 19), (fx - 1.5, base_y - 19)]), clip(0.5 + 0.2 * (X < fx)), FERRO)
        c.m(elip(fx + 0.5, base_y - 21, 1.8, 1.8) & ~elip(fx + 0.5, base_y - 21, 0.7, 0.7), "#2a2a32")
        c.r(rect(fx - 1, fy + 1, fx + 2, base_y - 3), 0.8, CERA)
        c.p(fx + 1, fy + 3, "#ece4c8")
        e.m(elip(fx + 0.5, fy - 1, 1.2, 2.4), "#ff9a3a")
        e.m(elip(fx + 0.5, fy - 0.4, 0.7, 1.4), "#ffe27a")
        e.p(fx + 0.5, fy, "#ffffff")
    c.contornar("#060404", 0.45)
    return c, e


def quadro_paisagem() -> Camada:
    """O quadro de paisagem na parede: moldura dourada entalhada (filete, gola com folhas, cantoneiras com rosetas) e a
    tela a óleo com céu, serra, o vale com o rio, a mata e o campo em pinceladas, sem gente; a corrente no prego."""
    c = Camada()
    x0, y0, x1, y1 = QUADRO
    nf = ruido(140, 1.3)
    tela = rect(x0 + 6, y0 + 6, x1 - 6, y1 - 6)
    ty_ = (Y - y0 - 6) / (y1 - y0 - 12)
    pin = ruido(141, 2.2, 1.0)
    ceu = misturar("#6a86a8", "#e8d2a4", 0.0)
    rgb = np.zeros((H, W, 3), np.float32) + ceu
    rgb = hexa("#5a7aa0") * (1 - ty_[:, :, None]) * 1.0 + hexa("#e8cc98") * ty_[:, :, None]
    nuv = np.clip((ruido(142, 9, 3) - 0.55) * 4, 0, 1) * (ty_ < 0.4)
    rgb = rgb + (hexa("#f2e6cc") - rgb) * (np.floor(nuv * 3) / 3 * 0.7)[:, :, None]
    serra = Y > (y0 + 34 - 9 * ruido(143, 14)[0][None, :] - 3 * ruido(144, 5)[0][None, :])
    rgb = np.where(serra[:, :, None], hexa("#7a8a9e") * (0.9 + 0.15 * pin)[:, :, None], rgb)
    morro = Y > (y0 + 44 - 8 * np.sin((X - x0) * 0.05) - 3 * ruido(145, 6)[0][None, :])
    rgb = np.where(morro[:, :, None], (hexa("#4e6a3a") * (0.8 + 0.35 * pin)[:, :, None]), rgb)
    campo = Y > y0 + 52 + 3 * np.sin((X - x0) * 0.08)
    rgb = np.where(campo[:, :, None], hexa("#a8944a") * (0.75 + 0.35 * pin)[:, :, None], rgb)
    rio = campo & (np.abs(X - (x0 + 60 + (Y - y0 - 52) * 1.6 + 4 * np.sin(Y * 0.5))) < 1.2 + (Y - y0 - 52) * 0.25)
    rgb = np.where(rio[:, :, None], hexa("#c8d8e0") * (0.85 + 0.2 * pin)[:, :, None], rgb)
    g = np.random.default_rng(146)
    for _ in range(26):
        x, y = x0 + 8 + g.random() * 30, y0 + 40 + g.random() * 18
        r = 2 + g.random() * 3
        m = elip(x, y, r, r * 1.2) & tela
        rgb = np.where(m[:, :, None], hexa("#2a4228") * (0.8 + 0.5 * (Y < y)[:, :, None] * 0.6), rgb)
    for (xa, ya) in ((x1 - 26, y0 + 30), (x1 - 18, y0 + 34)):
        tr_ = elip(xa, ya, 5, 9) & tela
        rgb = np.where(tr_[:, :, None], hexa("#22381e") * (0.8 + 0.6 * ((X > xa) & (Y < ya))[:, :, None] * 0.5), rgb)
        rgb = np.where((rect(xa - 0.5, ya + 8, xa + 1, ya + 14) & tela)[:, :, None], hexa("#3a2a1a"), rgb)
    rgb = rgb * (0.94 + 0.08 * ((np.floor(X + Y * 0.6) % 2) == 0))[:, :, None]      # trama da tela
    c.c[tela, :3] = np.clip(rgb[tela] * 0.8, 0, 1)
    c.c[tela, 3] = 1.0
    c.m(tela, "#2a1a08", 0.12)
    c.m(rect(x0 + 6, y0 + 6, x1 - 6, y0 + 8), "#000000", 0.35)
    c.m(rect(x0 + 6, y0 + 6, x0 + 8, y1 - 6), "#000000", 0.3)
    # Moldura: filete de fora, gola com folhas em relevo, filete de dentro e as rosetas nos cantos.
    fora = rect(x0, y0, x1, y1) & ~tela
    db = np.minimum(np.minimum(X - x0, x1 - 1 - X), np.minimum(Y - y0, y1 - 1 - Y))
    lado_luz = (Y - y0 < 6) & (Y - y0 <= x1 - 1 - X) | (X - x0 < 6) & (X - x0 <= y1 - 1 - Y)
    perf = np.select([db < 1, db < 2, db < 4.5, db < 5.5], [0.35, 0.8, 0.55, 0.25], 0.7)
    folha_ = (db >= 2) & (db < 4.5) & (((X + Y) % 4) < 1.5)
    c.r(fora, clip(perf + 0.16 * lado_luz - 0.1 * ~lado_luz + 0.12 * folha_ + 0.05 * (nf - 0.5)), LATAO)
    for (cx_, cy_) in ((x0 + 3, y0 + 3), (x1 - 4, y0 + 3), (x0 + 3, y1 - 4), (x1 - 4, y1 - 4)):
        esfera(c, cx_, cy_, 3.4, LATAO)
        c.p(cx_, cy_, "#4e320e")
    c.m(traco([(x0 + 20, y0), ((x0 + x1) / 2, y0 - 12), (x1 - 20, y0)]), "#3a3a44", 0.9)
    esfera(c, (x0 + x1) / 2, y0 - 12, 1.6, LATAO)
    return c


def primeiro_plano() -> Camada:
    """Bem perto da câmera (desfocada): a samambaia num vaso de barro no canto de baixo à esquerda."""
    c = Camada()
    c.r(poly([(-10, 330), (22, 330), (18, 362), (-6, 362)]), clip(0.4 + 0.2 * (Y < 334)), TERRA)
    g = np.random.default_rng(129)
    for k in range(9):
        a = -math.pi / 2 + 0.9 - k * 0.2
        x0, y0 = 6, 332
        comp = 40 + g.random() * 22
        pts = [(x0 + math.cos(a) * l, y0 + math.sin(a) * l + (l / 30) ** 2 * 5) for l in np.linspace(0, comp, 10)]
        tubo(c, pts, 2.4, FOLHA, r1=0.8)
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


def mancha_de_sol(trans: np.ndarray, ty_tampo: np.ndarray, dx: float, dh: float) -> np.ndarray:
    """Recorte de luz da janela nos tampos: cada ponto de um tampo olha de volta, contra o raio de sol, até a parede;
    se cair no vidro, recebe o sol com a sombra do chumbo, do mainel e da travessa (dx, dh: o raio anda dx para o lado
    e desce dh enquanto vem da parede até a beira)."""
    yi = np.clip(YA.astype(np.int32), 0, H - 1)
    xi = np.clip(XA.astype(np.int32), 0, W - 1)
    tyg = ty_tampo[yi, xi]
    ok = tyg > 0
    t = 1 - np.clip((tyg - YA) / D, 0, 1)
    syw = tyg - D - dh * t
    sxw = XA + (DX - dx) * t
    x0, y0, x1, y1 = JAN
    dentro = ok & (sxw >= x0) & (sxw < x1) & (syw >= y0) & (syw < y1)
    v = trans[np.clip(syw.astype(np.int32), 0, H - 1), np.clip(sxw.astype(np.int32), 0, W - 1)]
    return desfocar(np.where(dentro, v, 0).astype(np.float32)[:, :, None], 1.5)[:, :, 0]


def feixes(trans: np.ndarray, dx: float, dh: float) -> np.ndarray:
    """Feixe volumétrico: o vidro da janela arrastado na direção do raio (com as listras do chumbo)."""
    x0, y0, x1, y1 = JAN
    so = np.zeros((H, W), np.float32)
    so[y0:y1, x0:x1] = trans[y0:y1, x0:x1]
    acc = np.zeros((H, W), np.float32)
    passos = 40
    vx, vy = dx - DX, dh + D
    for k in range(1, passos + 1):
        q = k / passos * 1.15
        sx, sy = int(round(vx * q)), int(round(vy * q))
        acc += np.roll(np.roll(so, sy, 0), sx, 1) * min(1.0, q * 3) * max(0.0, 1 - q / 1.15) ** 1.3 / passos * 3.4
    acc[:14] = 0
    return desfocar_f(ampliar(acc[:, :, None]), 10)[:, :, 0]


def montar() -> Image.Image:
    P = PERIODO
    cfg = {
        "manha": dict(amb="#d4ccc0", k_amb=0.5, sol="#fff0d6", k_sol=1.1, k_mancha=1.3, dx=-80, dh=110, k_lamp=0.5,
                      k_feixe=0.34, fill=0.42, quente="#fff2dc", fria="#203452"),
        "tarde": dict(amb="#a47c76", k_amb=0.42, sol="#ffa25a", k_sol=1.0, k_mancha=1.45, dx=-140, dh=78, k_lamp=0.8,
                      k_feixe=0.5, fill=0.26, quente="#ffcf90", fria="#2a1a3a"),
        "noite": dict(amb="#3e5080", k_amb=0.42, sol="#88a8f0", k_sol=1.05, k_mancha=1.2, dx=-60, dh=120, k_lamp=1.0,
                      k_feixe=0.2, fill=0.06, quente="#ffd8a0", fria="#0a1630"),
    }[P]

    c_parede = parede()
    c_jan, e_jan, trans = janela()
    c_cor_t, c_cor_f = corrimao()
    c_ara, e_ara = arandelas()
    c_lp, e_lp = arandelas(porta=True)
    c_quadro = quadro_paisagem()
    c_piso = piso()
    c_esc, ty_tampo = escada()
    c_sap, c_and, c_iv, c_v = sapatos(), andador(), cadeira_iv(), cadeira_v()
    c_frente = primeiro_plano()

    img = np.zeros((H * ESC, W * ESC, 3), dtype=np.float32)
    for cam, r in ((c_parede, 1.0), (c_jan, 1.0)):
        img = sobre(img, desfocar_rgba(ampliar(cam.c), r))
    for cam, r in ((c_quadro, 0.8), (c_cor_t, 0.7), (c_ara, 0.6)):
        a = desfocar_rgba(ampliar(cam.c), r)
        sh = sombra_projetada(a[:, :, 3], -2, 3, 4)
        img = img * (1 - 0.5 * sh[:, :, None])
        img = sobre(img, a)
    img = sobre(img, desfocar_rgba(ampliar(c_piso.c), 0.6))
    img = sobre(img, desfocar_rgba(ampliar(c_esc.c), 0.35))
    a = desfocar_rgba(ampliar(c_lp.c), 0.4)
    img = img * (1 - 0.5 * sombra_projetada(a[:, :, 3], -2, 3, 4)[:, :, None])
    img = sobre(img, a)
    # Sombras de contato dos objetos nos tampos.
    ao = Camada()
    for (cx, cy, rx, ry, a) in ((106, 318, 26, 4, 0.6), (108, 309, 20, 3, 0.35), (350, 246, 22, 4, 0.5),
                                (354, 236, 18, 3, 0.35), (462, 210, 28, 4.5, 0.6), (468, 198, 24, 3.5, 0.4),
                                (590, 175, 32, 4.5, 0.6), (596, 163, 27, 3.5, 0.4), (206, 288, 6, 1.8, 0.6),
                                (246, 288, 5, 1.6, 0.6), (282, 252, 5, 1.6, 0.6)):
        ao.m(elip(cx, cy, rx, ry), "#000000", a)
    img = img * (1 - desfocar_rgba(ampliar(ao.c), 6)[:, :, 3:4])
    frente_alfa = np.zeros(img.shape[:2], np.float32)
    for cam, r in ((c_sap, 0.2), (c_and, 0.2), (c_iv, 0.2), (c_v, 0.2), (c_cor_f, 0.2)):
        a = desfocar_rgba(ampliar(cam.c), r)
        img = sobre(img, a)
        frente_alfa = np.maximum(frente_alfa, a[:, :, 3])
    eh_fundo = 1 - np.clip(frente_alfa, 0, 1)

    # ── Luz: ambiente (multiplica) + janela, manchas de sol, lamparinas e lanterna (somam).
    luz = np.zeros_like(img) + hexa(cfg["amb"]) * cfg["k_amb"]
    sol = hexa(cfg["sol"])
    x0, y0, x1, y1 = JAN
    cxw, cyw = (x0 + x1) / 2, (y0 + y1) / 2
    luz += (luz_pontual(cxw, cyw + 10, 120, 1.3) * 0.7)[:, :, None] * sol * cfg["k_sol"]
    luz += (luz_pontual(cxw - 50, 190, 110, 0.6) * 0.35)[:, :, None] * sol * cfg["k_sol"]       # rebote nos tampos altos
    luz += (luz_pontual(380, 230, 300, 0.6) * cfg["fill"])[:, :, None] * sol
    luz *= (1 - 0.35 * np.clip((0.5 - XA / W) / 0.5, 0, 1) * np.clip((0.6 - YA / H) / 0.6, 0, 1))[:, :, None]
    abaixo = np.clip((YA - FRENTE[np.clip(XA.astype(np.int32), 0, W - 1)] - 4) / 110, 0, 1)
    luz *= (1 - 0.42 * abaixo * eh_fundo)[:, :, None]                                   # a face da escada escurece para baixo
    mancha = mancha_de_sol(trans, ty_tampo, cfg["dx"], cfg["dh"])
    luz += (mancha * eh_fundo)[:, :, None] * sol * cfg["k_mancha"]
    kl = cfg["k_lamp"]
    for i, (fx, fy) in enumerate(ARANDELAS):
        luz += (luz_de_chama(fx, fy + 22, 92, 0.95, 3 + i) * 1.0)[:, :, None] * hexa("#ff9440") * kl
        luz += (luz_pontual(fx, fy, 16, 1.0) * 0.7)[:, :, None] * hexa("#ffd890") * kl
    for (lx, ly), sd in ((LANTERNA, 9), (LUZ_PORTA, 10)):
        luz += (luz_de_chama(lx, ly + 18, 72, 0.95, sd) * 0.9)[:, :, None] * hexa("#ff9440") * kl
        luz += (luz_pontual(lx, ly, 14, 1.0) * 0.7)[:, :, None] * hexa("#ffd890") * kl
    img = img * luz

    # ── Emissivos: vidro da janela, chamas, com halo.
    img = sobre(img, desfocar_rgba(ampliar(e_jan.c), 1.0) * np.array([1, 1, 1, 0.96], np.float32))
    jan_h = desfocar_rgba(ampliar(e_jan.c), 1.0)
    halo = jan_h[:, :, :3] * jan_h[:, :, 3:4]
    img += desfocar(np.clip(halo, 0, 1), 14) * 0.25 * cfg["k_sol"]
    e_ara.c = np.maximum(e_ara.c, e_lp.c)
    em = desfocar_rgba(ampliar(e_ara.c), 0.3)
    ganho = 0.75 + 0.35 * kl
    img = img * (1 - em[:, :, 3:4]) + em[:, :, :3] * em[:, :, 3:4] * ganho
    hh = em[:, :, :3] * em[:, :, 3:4]
    img += (desfocar(hh, 5) * 0.8 + desfocar(hh, 18) * 0.7) * ganho * (0.4 + 0.6 * kl)

    # ── Feixe volumétrico com poeira.
    fe = feixes(trans, cfg["dx"], cfg["dh"]) * (1 - 0.75 * jan_h[:, :, 3])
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

    # ── Primeiro plano desfocado e escurecido.
    fr = desfocar_rgba(ampliar(c_frente.c), 8)
    img = sobre(img, fr * np.array([0.1, 0.1, 0.11, 1], np.float32))

    # ── Bloom, curva de tom, cor, calma no alto da esquerda, vinheta e grão.
    lum = img.mean(2, keepdims=True)
    claro = np.clip(img * (lum > 0.78), 0, 3)
    img += desfocar_f(claro, 10) * 0.32 + desfocar_f(claro, 36) * 0.28
    joelho = 0.72
    img = np.where(img < joelho, img, joelho + (1 - joelho) * (1 - np.exp(-(img - joelho) / (1 - joelho))))
    quente, fria = hexa(cfg["quente"]), hexa(cfg["fria"])
    lum = np.clip(img.mean(2, keepdims=True), 0, 1)
    img = img * (0.78 + 0.22 * (lum * quente + (1 - lum) * (fria * 0.5 + 0.5)))
    img = np.clip((img - 0.5) * 1.07 + 0.5, 0, 1.3)
    xn, yn = XS / (W * ESC), YS / (H * ESC)
    calma = (np.clip((0.5 - xn) / 0.16, 0, 1) * np.clip((0.56 - yn) / 0.16, 0, 1))[:, :, None]
    media = desfocar_f(np.clip(img, 0, 1.3), 18)
    img = media + (img - media) * (1 - 0.4 * calma)
    img *= 1 - 0.12 * calma
    v = (xn - 0.55) ** 2 * 1.1 + (yn - 0.5) ** 2 * 1.4
    img *= (1 - np.clip(v - 0.08, 0, 1) * 0.8)[:, :, None]
    img += (g.random(img.shape[:2]).astype(np.float32)[:, :, None] - 0.5) * 0.022
    return Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8))


def main() -> None:
    global PERIODO
    PASTA.mkdir(parents=True, exist_ok=True)
    for p in [a for a in sys.argv[1:] if a in PERIODOS] or list(PERIODOS):
        PERIODO = p
        img = montar()
        nome = f"escada-gmfcs-{p}"
        img.save(PASTA / f"{nome}.webp", quality=85, method=6)
        img.resize((960, 540), Image.LANCZOS).save(PASTA / f"{nome}-960.webp", quality=84, method=6)
        print(nome, (PASTA / f"{nome}.webp").stat().st_size // 1024, "KB,",
              (PASTA / f"{nome}-960.webp").stat().st_size // 1024, "KB (960)")


if __name__ == "__main__":
    main()
