#!/usr/bin/env python3
"""Cenário HD-2D do vídeo 05 do Orto Questões: a FORTALEZA DO COTOVELO (09/12/2026).

O vídeo 05 (cotovelo instável, partes 1 e 2) conta o cotovelo como uma fortaleza (BRAINSTORM.md da pasta do vídeo):
o baluarte em bico da frente é o coronoide; as duas correntes da ponte levadiça, uma de cada lado do portão, são os
colaterais; a torre redonda cingida por um anel de ferro é a cabeça do rádio no ligamento anular (o contraforte, a
escora); a torre de menagem e a muralha de trás seguram o conjunto; e uma ponte de arcos desce o vale até o fortim do
punho (a membrana interóssea e a radioulnar distal, a Essex-Lopresti). Arte original feita por código (numpy + PIL),
na técnica de scripts/cenarios/video_urgencia.py: pintada em pixel art 640 x 360, camada por camada (classe Camada,
sementes fixas, rampas de 5 a 8 tons com pontilhado ordenado), cantaria bloco a bloco (juntas, quina de luz, tom por
bloco, escorridos e musgo), e montada em 3x (1920 x 1080) com a luz calculada por pixel: céu emissivo, perspectiva
aérea, faces voltadas para o sol, sombras projetadas, poças de luz das tochas e braseiros com queda em degraus,
janelas acesas, reflexo no fosso, raios de sol pelas nuvens, névoa no vale, bloom, mapeamento de tom, correção de
cor, vinheta e grão.

Duas versões, cada uma nas três horas do dia:
- `fortaleza`: a fortaleza de pé (parte 1 do vídeo: quem segura o cotovelo e o primeiro cerco);
- `fortaleza-cerco`: as muralhas que caem e a reconstrução (parte 2: coronoide, tríade, posteromedial): o bico do
  baluarte partido com o entulho, a torre redonda destelhada e rachada com o anel de ferro rompido, a corrente da
  esquerda partida, andaimes e o guindaste de madeira subindo um bloco, a fumaça e as fogueiras do cerco no vale.

Os 45% da esquerda (onde o vídeo escreve) ficam calmos: o vale, o rio, a ponte de arcos e o fortim, longe e na névoa;
a fortaleza e as luzes fortes vão do centro para a direita.

Gera public/pixel/videos/fortaleza[-cerco]-{manha,tarde,noite}.webp (1920 x 1080) e as versões -960 (960 x 540).

A fortaleza acesa por lugar (10/12/2026, BRAINSTORM.md do vídeo 05, seções 5 e 7): ao pintar, cada peça marca os
pixels que ficaram à vista no mapa QUEM; daí saem as máscaras public/pixel/videos/fortaleza[-cerco]-mascara-<lugar>.png
(1920 x 1080, cinza, borda suave), no mesmo mecanismo da luva do vídeo 44, para o motor acender o lugar falado e
pôr a placa de latão (tela.FORT_LUGARES, FORT_ROTULO). Lugares e o que são no cotovelo:
  baluarte        o baluarte em bico (o coronoide; no cerco, com o entulho do bico partido)
  corrente-fora   a corrente do lado da torre, à direita (o colateral lateral; no cerco, a partida)
  corrente-dentro a corrente do outro lado do portão (o colateral medial)
  portao          a casa do portão, o vão e a ponte levadiça (a cápsula)
  torre           a torre redonda com a cinta (a cabeça do rádio)
  cinta           só a cinta de ferro da torre (o ligamento anular)
  menagem         a torre de menagem (o encaixe: o úmero distal na ulna)
  muralha-tras    a muralha de trás e a torre quadrada dela (o olécrano)
  ponte           a ponte de arcos e o fortim do punho (a membrana interóssea e a radioulnar distal)
O lado de fora (lateral) é o da torre redonda, à direita; o cerco entra por ele.
Retoque de leitura (10/12/2026): faces do baluarte com mais contraste, quina viva e cordão em V (o bico lê como bico);
cinta da torre mais alta, de ferro claro com aros de latão, rebites e sombra embaixo; correntes de elos maiores, com
contorno escuro e argolas de latão; a ponte de arcos numa camada própria, menos desfocada e com menos névoa.

Uso: python3 scripts/cenarios/video_fortaleza.py [manha] [tarde] [noite] [cerco|inteira] [mascaras]
(só "mascaras": gera as máscaras das duas versões sem repintar as imagens)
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
CERCO = False

# Lugares da fortaleza acesa (ver o docstring): a ordem é a do índice no mapa QUEM.
LUGARES = ("baluarte", "corrente-fora", "corrente-dentro", "portao", "torre", "cinta", "menagem", "muralha-tras",
           "ponte")
CORRENTES: dict = {}          # máscaras das correntes, preenchidas por portao()
PONTE_M: dict = {}            # máscara da ponte de arcos e do fortim, preenchida por ponte_do_punho()
CINTA_M: dict = {}            # máscara da cinta de ferro, preenchida por torre_redonda()
QUEM = np.full((360, 640), -1, np.int16)   # lugar à vista em cada pixel (pintar())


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




# ─────────────────────────────── Materiais próprios da fortaleza ───────────────────────────────
MURO = rampa(["#16151c", "#24222a", "#353139", "#49444a", "#5f5858", "#786f69", "#93887c", "#b0a390"])   # cantaria
MURO_ESC = rampa(["#0f0f15", "#18171f", "#24222b", "#312e37", "#403b43", "#514a50", "#655b5d"])            # muralha de trás
ARDOSIA = rampa(["#0d1019", "#151a27", "#1f2637", "#2a3449", "#38445c", "#4a5872", "#61708c"])           # telhado
GRAMA = rampa(["#0b130c", "#132014", "#1c2e1a", "#273f21", "#33522a", "#426833", "#567e3e", "#6c9248"])
ROCHA = rampa(["#121117", "#1c1a22", "#28252e", "#36323b", "#45404a", "#57515a", "#6c656d", "#847b80"])
TERRA = rampa(["#1a130d", "#281e15", "#392b1e", "#4c3a28", "#614b33", "#79603f", "#92764e"])
VERDE = rampa(["#061714", "#0a2420", "#0f3530", "#14655e", "#1e7d74", "#2c968a"])                       # estandarte
OURO = rampa(["#3a2a08", "#6a4c12", "#9a7020", "#c8983c", "#f4cf7c", "#fff0c0"])
FERRO_C = rampa(["#101016", "#20202a", "#34343f", "#4e4e5c", "#6e6e7e", "#9696a4", "#c4c4cc"])          # ferro batido
AGUA = rampa(["#08121c", "#0e1c2a", "#15283a", "#1e374c", "#2a4960", "#3a5d76"])

# Pontos de referência (pixels da arte).
CHAO_Y = 230                  # pé das muralhas no planalto
TORRE = (584, 28, 100, 232)   # torre redonda: centro x, raio, topo, base
ANEL_Y = 150                  # cinta de ferro da torre redonda (o "ligamento anular")
MENAGEM = (428, 494, 70)      # torre de menagem: x0, x1, topo
PORTAO = (500, 542, 132)      # casa do portão: x0, x1, topo
VAO = (509, 533, 188)         # vão do portão: x0, x1, topo do arco
PONTE = (230, 277)            # ponte levadiça: y do pé do portão e da ponta
BICO = 452                    # aresta do baluarte em bico (o coronoide)
VIGIA = (302, 328, 120)       # torrinha de vigia da esquerda
SOL_POS = {"manha": (540, 62), "tarde": (566, 150), "noite": (212, 50)}

# Mapa de "quanto o pixel encara o sol" (0 = sombra própria, 1 = face cheia ao sol), preenchido ao pintar.
SOL = np.zeros((H, W), np.float32)


def marcar_sol(mask, k) -> None:
    global SOL
    SOL = np.where(np.asarray(mask, bool), np.broadcast_to(np.asarray(k, np.float32), (H, W)), SOL)


def suave(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def alvenaria(c: Camada, mask, U, V, bw: float, bh: float, v0, seed: int, cores=MURO, escorrido: float = 0.6,
              musgo_y: float | None = None, pont: float = 0.9) -> None:
    """Cantaria bloco a bloco sobre a máscara. U corre ao longo da fiada, V desce (em pixels). Cada bloco tem tom
    próprio, quina de luz em cima, sombra embaixo e junta escura; por cima, escorridos de chuva e musgo no pé."""
    mask = np.asarray(mask, bool)
    if not mask.any():
        return
    fila = np.floor(V / bh)
    desl = (fila % 2) * bw * 0.5 + hash2(fila, 3, seed) * bw * 0.35
    col = np.floor((U + desl) / bw)
    ty = V - fila * bh
    tx = U + desl - col * bw
    larg = bw * (0.75 + 0.5 * hash2(col, fila, seed + 1))      # blocos de comprimentos diferentes
    tom = (hash2(col, fila, seed) - 0.5) * 0.2
    v = np.asarray(v0, np.float32) + tom + (fbm(seed, 10) - 0.5) * 0.12
    v = np.where((ty >= 0.6) & (ty < 1.6), v + 0.11, v)
    v = np.where(ty >= bh - 1, v - 0.07, v)
    v = np.where(tx >= bw - 1, v - 0.05, v)
    v = np.where(tx < 1, v + 0.04, v)
    junta = (ty < 0.6) | (tx < 0.55) | (tx > larg)
    v = np.where(junta, v - 0.3, v)
    lasca = (hash2(col, fila, seed + 7) > 0.93) & (ty > bh * 0.45) & (tx > bw * 0.5)
    v = np.where(lasca, v - 0.16, v)
    if escorrido > 0:
        esc = ruido(seed + 40, 1.2, 14)
        v = v - np.clip(esc - 0.58, 0, 1) * escorrido
    c.r(mask, np.clip(v, 0, 0.999), cores, pont=pont)
    if musgo_y is not None:
        mg = mask & (Y > musgo_y - 10 * fbm(seed + 9, 6)) & (fbm(seed + 11, 4) > 0.5) & junta
        c.r(mg, 0.3 + 0.3 * fbm(seed + 12, 3), GRAMA, a=0.85)
        mg2 = mask & (Y > musgo_y + 2) & (fbm(seed + 13, 3) > 0.56)
        c.r(mg2, 0.25 + 0.3 * fbm(seed + 14, 2), GRAMA, a=0.7)


def merloes(c: Camada, x0, x1, topo, alt: int = 6, larg: int = 6, vao: int = 4, v0=0.55, seed: int = 1,
            cores=MURO, k_sol=0.7, cornija=True) -> np.ndarray:
    """Ameias: os merlões, o friso de cornija com mísulas embaixo, e a sombra de cada merlão. Devolve a máscara."""
    m = np.zeros((H, W), bool)
    x = x0
    i = 0
    while x < x1:
        xa = min(x + larg, x1)
        m |= rect(x, topo, xa, topo + alt)
        x += larg + vao
        i += 1
    alvenaria(c, m, X, Y - topo, 4, 3, v0 + 0.05 * (X - x0) / max(x1 - x0, 1), seed, cores, escorrido=0.2)
    c.m(m & (Y < topo + 1), cores[-1], 0.55)                     # quina de luz no topo
    c.m(m & ~np.roll(m, -1, 1) & (X > x0 + 1), cores[1], 0.5)    # borda direita de cada merlão
    marcar_sol(m, k_sol)
    if cornija:
        cj = rect(x0 - 1, topo + alt, x1 + 1, topo + alt + 2)
        c.r(cj, 0.62 + 0.0 * X, cores)
        c.m(cj & (Y >= topo + alt + 1), cores[2], 0.9)
        for xm in range(int(x0) + 2, int(x1) - 1, 5):            # mísulas do balcão
            c.ret(xm, topo + alt + 2, 2, 2, cores[2])
            c.p(xm, topo + alt + 2, cores[4])
        marcar_sol(cj, k_sol)
        m |= cj
    return m


def seteira(c: Camada, e: Camada, x, y, alt: int = 7, aceso: float = 0.0, larg: int = 1) -> None:
    """Fresta de flecha com o arco do topo, a moldura de pedra e, se aceso, a luz de dentro (no emissivo)."""
    c.m(rect(x - 1, y - 1, x + larg + 1, y + alt + 1), MURO[4], 0.8)
    c.m(rect(x, y, x + larg, y + alt), "#07070a")
    c.p(x - 1, y + alt, MURO[6])
    if aceso > 0:
        e.m(rect(x, y + 1, x + larg, y + alt), "#ffb050", aceso)
        e.p(x, y + alt - 1, "#ffe2a0", aceso)


def janela(c: Camada, e: Camada, x, y, w: int = 4, h: int = 7, aceso: float = 0.0, grade=True) -> None:
    """Janela em arco pleno com moldura, peitoril, gradinha e vidro aceso (emissivo)."""
    arco = elip(x + w / 2 - 0.5, y + w / 2, w / 2 + 0.3, w / 2 + 0.3) & (Y < y + w / 2)
    corpo = rect(x, y + w / 2, x + w, y + h) | arco
    moldura = (elip(x + w / 2 - 0.5, y + w / 2, w / 2 + 1.4, w / 2 + 1.4) & (Y < y + w / 2)) | rect(x - 1, y + w / 2, x + w + 1, y + h + 1)
    c.m(moldura & ~corpo, MURO[5])
    c.m(rect(x - 2, y + h, x + w + 2, y + h + 2), MURO[6])
    c.m(rect(x - 2, y + h + 1, x + w + 2, y + h + 2), MURO[3])
    c.m(corpo, "#08080c")
    if aceso > 0:
        e.m(corpo, "#ff9a40", aceso)
        e.m(corpo & (Y > y + h * 0.45), "#ffd27a", aceso)
    if grade:
        c.m(corpo & (np.abs(X - (x + w / 2 - 0.5)) < 0.5), "#16110c", 0.95)
        c.m(corpo & (np.abs(Y - (y + h * 0.55)) < 0.5), "#16110c", 0.95)


def tocha(c: Camada, e: Camada, x, y, k: float = 1.0) -> None:
    """Archote de parede: suporte de ferro com aro, cabo de madeira e chama (emissivo)."""
    c.m(rect(x - 1, y + 4, x + 2, y + 5), FERRO[4])
    c.m(rect(x, y + 1, x + 1, y + 7), MADEIRA[4])
    c.p(x, y + 1, MADEIRA[6])
    c.m(rect(x - 1, y + 7, x + 2, y + 8), FERRO[3])
    e.m(elip(x + 0.5, y - 1.0, 1.6, 3.0), "#ff7a2a", k)
    e.m(elip(x + 0.5, y - 0.2, 1.1, 2.0), "#ffc050", k)
    e.m(elip(x + 0.5, y + 0.5, 0.6, 1.0), "#fff4c8", k)


def braseiro(c: Camada, e: Camada, x, y, k: float = 1.0) -> None:
    """Braseiro de ferro sobre tripé, com a bacia de grade, as brasas e o fogo alto."""
    for dx in (-3, 0, 3):
        c.m(traco([(x, y - 2), (x + dx * 1.4, y + 9)]), FERRO[3])
    c.m(elip(x, y - 3, 5, 2.2) & (Y >= y - 3), FERRO[2])
    c.m(rect(x - 5, y - 4, x + 6, y - 3), FERRO[5])
    for xx in range(x - 4, x + 5, 2):
        c.p(xx, y - 2, FERRO[5])
    e.m(elip(x, y - 4, 4.4, 1.4), "#c03a10", k)
    e.m(elip(x, y - 7, 3.2, 4.4) & (Y < y - 3), "#ff7a2a", k)
    e.m(elip(x - 0.5, y - 7.5, 2.0, 3.4) & (Y < y - 4), "#ffc450", k)
    e.m(elip(x, y - 6, 1.0, 1.8), "#fff4d0", k)
    e.p(x + 2, y - 12, "#ffb040", 0.7 * k)
    e.p(x - 2, y - 14, "#ff8a30", 0.5 * k)


def estandarte(c: Camada, x, y, w: int, h: int, seed: int, rasgado: bool = False) -> None:
    """Estandarte de pano verde da marca, pendurado numa vara: dobras, franja dourada, rabo de andorinha e, no meio,
    o ladrilho das alternativas em ouro (quatro losangos)."""
    vara = rect(x - 2, y - 1, x + w + 2, y + 1)
    c.r(vara, 0.6 + 0.0 * X, MADEIRA)
    c.p(x - 2, y - 1, LATAO[5])
    c.p(x + w + 1, y - 1, LATAO[5])
    corpo = rect(x, y + 1, x + w, y + h)
    rabo = (Y > y + h - 4) & (np.abs(X - (x + w / 2 - 0.5)) < (Y - (y + h - 4)) * (w / 8))
    corpo &= ~rabo
    if rasgado:
        corte = (Y > y + h * 0.55) & (ruido(seed, 2, 3) > 0.55)
        corpo &= ~corte
    dobra = np.sin((X - x) / w * math.pi * 3 + 0.7) * 0.5 + 0.5
    v = 0.32 + 0.4 * dobra - 0.15 * (Y - y) / h
    c.r(corpo, np.clip(v, 0, 0.999), VERDE)
    c.m(corpo & ((X == x) | (X == x + w - 1)), OURO[3], 0.9)
    c.m(corpo & (Y == y + 1), OURO[4])
    cx, cy = x + w / 2 - 0.5, y + h * 0.42
    for dx, dy in ((-1.6, 0), (1.6, 0), (0, -1.6), (0, 1.6)):
        losango = (np.abs(X - cx - dx) + np.abs(Y - cy - dy)) <= 1.2
        c.r(losango & corpo, 0.75 + 0.0 * X, OURO)
    marcar_sol(corpo, 0.35 + 0.4 * dobra)


def corrente(c: Camada, a, b, partida: float = 1.0, k_sol=0.5) -> np.ndarray:
    """Corrente de elos de ferro de a até b (frações > partida ficam faltando: corrente rompida, com o pedaço solto
    pendurado). Elos grandes alternando de frente (argola vazada) e de lado (barra), cada um com o lado da luz claro,
    a quina de brilho e um contorno escuro de 1 px que separa a corrente da cantaria (retoque de leitura de
    10/12/2026: no tamanho do vídeo, as correntes antigas sumiam na pedra). Devolve a máscara da corrente."""
    (ax, ay), (bx, by) = a, b
    n = int(math.hypot(bx - ax, by - ay) / 2.9)
    flecha = 4.0
    elos = np.zeros((H, W), bool)
    pecas = []
    for i in range(n + 1):
        t = i / n
        if t > partida:
            break
        x = ax + (bx - ax) * t
        y = ay + (by - ay) * t + flecha * math.sin(math.pi * t)
        pecas.append((x, y, i % 2 == 0))
    if partida < 1.0:   # o pedaço que sobrou cai na vertical, balançando
        t = partida
        x = ax + (bx - ax) * t
        y = ay + (by - ay) * t + flecha * math.sin(math.pi * t)
        for j in range(6):            # balança para fora, torto, longe da linha que a corrente fazia
            pecas.append((x + 1.2 + j * 1.6 + math.sin(j * 0.9) * 0.6, y + 2.5 + j * 2.3 - j * j * 0.08, j % 2 == 0))
        for j in range(5):            # o outro pedaço caiu na ponta da ponte levadiça, esticado no chão
            pecas.append((bx + 2 + j * 2.8, by - 0.5 + (j % 2) * 0.4, j % 2 == 1))
    formas = []
    for x, y, frente in pecas:
        if frente:
            elo = elip(x, y, 1.9, 2.5) & ~elip(x, y, 0.7, 1.2)
        else:
            elo = elip(x, y, 1.0, 2.1)
        formas.append((x, y, elo))
        elos |= elo
    # Contorno escuro em volta da corrente inteira (antes dos elos, por baixo).
    viz = np.zeros_like(elos)
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        viz |= np.roll(np.roll(elos, dy, 0), dx, 1)
    c.m(viz & ~elos, "#050507", 0.95)
    for x, y, elo in formas:
        lado = np.clip((x - X) * -0.45 + (y - Y) * 0.3, -1, 1)     # luz de cima e da direita (o lado da torre)
        c.r(elo, np.clip(0.62 + 0.3 * lado, 0, 0.999), FERRO_C, pont=0.4)
        c.m(elo & (np.abs(X - (x + 0.9)) < 0.6) & (Y < y), FERRO_C[6], 0.9)     # brilho na quina
        marcar_sol(elo, k_sol)
    return elos | viz


# ─────────────────────────────── O céu (emissivo) ───────────────────────────────
def ceu() -> np.ndarray:
    """O céu de cada hora, em faixas de pixel art (pontilhado), com nuvens iluminadas de lado, sol ou lua e estrelas."""
    P = PERIODO
    pal = {
        "manha": ["#4f82c8", "#6e9ad4", "#94b6e0", "#bcd2ea", "#e0e6e6", "#f6e8cc"],
        "tarde": ["#1e2150", "#3a2f68", "#7a4270", "#c45a5e", "#f08a58", "#ffc074"],
        "noite": ["#03050f", "#060a1c", "#0b1430", "#122042", "#1d3058", "#2c4470"],
    }[P]
    base = rampa(pal)
    cores = np.stack([base[int(i)] * (1 - (i % 1)) + base[min(int(i) + 1, len(pal) - 1)] * (i % 1)
                      for i in np.linspace(0, len(pal) - 1, 14)])
    t = np.clip(Y / 215.0, 0, 1)
    sx, sy = SOL_POS[P]
    brilho = np.exp(-(((X - sx) / 150) ** 2 + ((Y - sy) / 110) ** 2)) * (0.22 if P != "noite" else 0.12)
    v = t * 0.92 + brilho
    idx = np.clip(np.floor(v * len(cores) + (BAYER - 0.5) * 0.9), 0, len(cores) - 1).astype(np.int64)
    rgb = cores[idx].copy()
    # Nuvens: massas de ruído em camadas, com a borda virada para o sol clara e a barriga escura.
    if P == "manha":
        cl, cm, ce = hexa("#ffffff"), hexa("#d6e0ee"), hexa("#9aaecb")
        dens = fbm(501, 46, 4) * 0.8 + ruido(502, 120, 30) * 0.45
        nuv = np.clip((dens - 0.62) * 5, 0, 1) * suave(0, 40, Y) * (1 - suave(150, 190, Y))
    elif P == "tarde":
        cl, cm, ce = hexa("#ffd8a0"), hexa("#e2797a"), hexa("#5a3466")
        dens = fbm(511, 60, 4) * 0.7 + ruido(512, 160, 14) * 0.5
        nuv = np.clip((dens - 0.6) * 5, 0, 1) * suave(10, 50, Y) * (1 - suave(140, 175, Y))
    else:
        cl, cm, ce = hexa("#5a6c9a"), hexa("#26345a"), hexa("#0b1228")
        dens = fbm(521, 70, 4) * 0.75 + ruido(522, 180, 20) * 0.4
        nuv = np.clip((dens - 0.66) * 4, 0, 1) * suave(20, 60, Y) * (1 - suave(150, 190, Y))
    nuv = np.where(X < 420, np.clip(nuv - 0.55 * (1 - suave(100, 420, X)), 0, 1), nuv)   # ralas do lado do texto
    lado = np.clip((np.roll(dens, -3, 1) - dens) * -18 + (np.roll(dens, 3, 0) - dens) * 10 + 0.5, 0, 1)
    if P == "noite":
        lado = np.clip((np.roll(dens, 3, 1) - dens) * -18 + 0.5, 0, 1)
    tom = np.clip(lado * 0.9 + (dens - 0.6) * 0.6, 0, 1)
    tq = np.floor(tom * 4 + (BAYER - 0.5) * 0.8) / 3
    cor_n = np.where(tq[..., None] > 0.66, cl, np.where(tq[..., None] > 0.33, cm, ce))
    nq = np.clip(np.floor(nuv * 3 + (BAYER - 0.5) * 0.7) / 2, 0, 1)
    rgb = rgb * (1 - nq[..., None] * 0.92) + cor_n * nq[..., None] * 0.92
    # Sol / lua.
    d = np.hypot(X - sx, Y - sy)
    if P == "manha":
        rgb = np.where((d < 9)[..., None], hexa("#fff8e4"), rgb)
        rgb = np.where(((d >= 9) & (d < 11))[..., None], hexa("#fff0c8") * 0.9 + rgb * 0.1, rgb)
    elif P == "tarde":
        disco = d < 13
        faixas = (np.floor((Y - sy) / 2.5) % 2 == 0) & (Y > sy + 2)
        rgb = np.where(disco[..., None], np.where(faixas[..., None], hexa("#ff9a50"), hexa("#ffe0a0")), rgb)
    else:
        lua = d < 8
        cr = (fbm(531, 3) > 0.58) & lua
        rgb = np.where(lua[..., None], hexa("#e8ecf6"), rgb)
        rgb = np.where(cr[..., None], hexa("#b8c2d8"), rgb)
        rgb = np.where((lua & (np.hypot(X - sx - 3, Y - sy + 2) < 7) & (X > sx + 2))[..., None], hexa("#c8d0e4"), rgb)
        g = np.random.default_rng(541)
        for _ in range(420):
            x, y = int(g.random() * W), int(g.random() ** 1.6 * 190)
            if math.hypot(x - sx, y - sy) < 14:
                continue
            k = 0.35 + 0.65 * g.random()
            cor = ["#ffffff", "#cfe0ff", "#ffe8c8", "#aac4ff"][int(g.random() * 4)]
            rgb[y, x] = rgb[y, x] * (1 - k) + hexa(cor) * k
            if g.random() < 0.06 and 1 <= x < W - 1 and 1 <= y < H - 1:   # estrelas maiores em cruz
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    rgb[y + dy, x + dx] = rgb[y + dy, x + dx] * 0.55 + hexa(cor) * 0.45
        via = np.exp(-((X * 0.45 + Y - 150) / 26) ** 2) * fbm(551, 8)
        rgb += (np.clip(via - 0.25, 0, 1) * 0.22)[..., None] * hexa("#8ea0d8")
    return rgb.astype(np.float32)


# ─────────────────────────────── Montanhas e vale ───────────────────────────────
def montanhas() -> tuple[Camada, Camada]:
    """Duas cordilheiras: a distante (com neve nos picos, exceto à noite) e a mais perto, de mata escura."""
    longe, perto = Camada(), Camada()
    x = X[0]
    pal1 = {"manha": ["#55688e", "#6a7ea3", "#8195b8", "#9badc9", "#b8c6da", "#d8e0ea"],
            "tarde": ["#3c2a4e", "#5a3a5e", "#7a4a68", "#9c5c6e", "#c07670", "#e09a7e"],
            "noite": ["#0a1028", "#101834", "#162040", "#1d2a4c", "#26355a", "#324268"]}[PERIODO]
    neve_c = {"manha": ["#8a9ab8", "#b4c2d6", "#dfe6ee", "#f6f8fa"], "tarde": ["#8a5a70", "#c07a84", "#eaa898", "#ffd6b8"],
              "noite": ["#1a2448", "#28365e", "#3a4c78", "#50648e"]}[PERIODO]
    # Picos um a um (de trás para a frente): encosta da direita ao sol, da esquerda na sombra, ravinas em diagonal,
    # neve só no alto, com a borda de baixo recortada.
    picos = [(40, 128, 0.85), (118, 112, 0.7), (196, 134, 0.9), (262, 118, 0.75), (338, 104, 0.62), (420, 130, 0.8),
             (486, 114, 0.7), (560, 126, 0.85), (628, 110, 0.7), (300, 146, 1.0), (150, 150, 1.1), (520, 150, 1.0)]
    for i, (px, py, inc) in enumerate(picos):
        borda = ruido(620 + i, 3, 2) * 5 + ruido(640 + i, 9, 4) * 6
        m = (Y > py + np.abs(X - px) * inc + borda - 4) & (Y < 200)
        crista_x = px + (Y - py) * 0.18 * np.sin(i * 1.7) + (ruido(660 + i, 2, 6) - 0.5) * 6
        lado_sol = X > crista_x
        rav = np.sin((X - px) * 0.9 + (Y - py) * (1.4 if (i % 2) else -1.4) + ruido(680 + i, 3, 3) * 4)
        v = np.where(lado_sol, 0.62, 0.32) + 0.1 * (rav > 0.6) - 0.08 * (rav < -0.7)
        v = v - 0.22 * np.clip((Y - py) / 90, 0, 1) - (0.15 if i >= 9 else 0.0)
        longe.r(m, np.clip(v, 0, 0.999), rampa(pal1), pont=0.8)
        if i < 9:
            linha_neve = py + 16 + 7 * ruido(700 + i, 2, 1) + 4 * (rav > 0.3)
            neve = m & (Y < linha_neve)
            longe.r(neve, np.clip(np.where(lado_sol, 0.85, 0.4) + 0.1 * (rav > 0.6), 0, 0.999), rampa(neve_c), pont=0.6)
    crista2 = 176 + 18 * (fbm(611, 50, 4)[80] - 0.5) * 2 + 8 * np.sin(x / 37)
    alt2 = Y > crista2[None, :]
    copa = ruido(612, 3, 2)
    borda = alt2 & (Y < crista2[None, :] + 3) & (copa > 0.5)
    pal2 = {"manha": ["#1e2c36", "#28394a", "#344a5a", "#425c6a", "#53707a"],
            "tarde": ["#20182c", "#2c2036", "#3a2a42", "#4a364c", "#5c4456"],
            "noite": ["#04070f", "#070c18", "#0b1222", "#10182c", "#161f36"]}[PERIODO]
    lado2 = np.clip((np.roll(crista2, 1) - np.roll(crista2, -1)) * 0.8 + 0.5, 0, 1)
    v2 = 0.3 + 0.4 * lado2[None, :] - 0.3 * np.clip((Y - crista2[None, :]) / 40, 0, 1) + (ruido(613, 2) - 0.5) * 0.3
    perto.r(alt2 & ~borda, np.clip(v2, 0, 0.999), rampa(pal2))
    for i in range(0, W, 3):    # pinheirinhos recortando a crista
        h = 3 + int(hash2(i, 1, 614) * 4)
        y0 = crista2[i]
        pin = (np.abs(X - i - 1) < (Y - (y0 - h)) * 0.45) & (Y > y0 - h) & (Y < y0 + 2)
        perto.r(pin, 0.25 + 0.3 * hash2(i, 2, 615) + 0.0 * X, rampa(pal2))
    return longe, perto


def vale() -> tuple[Camada, Camada]:
    """O vale da esquerda, calmo e longe: a mata, o rio com o reflexo do céu, os prados, a ponte de arcos que desce
    até o fortim do punho no morrinho distante (a membrana e a radioulnar distal da Essex-Lopresti)."""
    c, e = Camada(), Camada()
    chao = Y > 212
    prof = np.clip((Y - 212) / 148, 0, 1)                   # 0 no horizonte, 1 na beira da tela
    # Lavouras em perspectiva: faixas que engrossam para perto, cada talhão com o seu tom (pasto, trigo, terra
    # arada com sulcos), separados por cercas vivas.
    fila = np.floor(np.sqrt(np.clip(Y - 212, 0, None)) * 1.9)
    col = np.floor((X + fila * 23) / (26 + fila * 9))
    tipo = hash2(col, fila, 703)
    v = 0.28 + 0.22 * fbm(701, 7) + 0.18 * (hash2(col, fila, 704) - 0.5)
    c.r(chao & (tipo < 0.55), np.clip(v, 0, 0.999), GRAMA, pont=1.0)
    marcar_sol(chao, 0.5)
    trigo = chao & (tipo >= 0.55) & (tipo < 0.8)
    sulco = (np.sin((X - Y * 0.9) * (1.6 - prof)) > 0.5)
    c.r(trigo, np.clip(v + 0.12 * sulco, 0, 0.999), rampa(["#2a2410", "#3e3418", "#5a4a22", "#76622e", "#93803c", "#ad9a4c"]))
    arada = chao & (tipo >= 0.8)
    c.r(arada, np.clip(v - 0.05 + 0.18 * sulco, 0, 0.999), TERRA)
    viva = chao & ((np.abs(np.sqrt(np.clip(Y - 212, 0, None)) * 1.9 - fila) < 0.09 + 0.05 * prof) |
                   (np.abs((X + fila * 23) / (26 + fila * 9) - col) < 0.03))
    c.r(viva, np.clip(0.18 + 0.2 * ruido(705, 2), 0, 0.999), GRAMA)
    # Arvoredos: copas em bolas, maiores para perto, com a sombra embaixo e o lado do sol mais claro.
    g = np.random.default_rng(702)
    arvores = sorted([(g.random() * 300, 214 + g.random() ** 1.4 * 120) for _ in range(230)], key=lambda p: p[1])
    for x, y in arvores:
        p = (y - 212) / 148
        r = 1.2 + p * 6.5
        if x > 236 + (y - 214) * -0.1 + 0 and y > 300:
            continue
        c.m(elip(x + r * 0.5, y + r * 0.7, r * 1.2, r * 0.35), "#000000", 0.35)
        if r > 3:
            c.m(rect(x - r * 0.12, y, x + r * 0.12 + 0.5, y + r * 0.8), MADEIRA[2])
        bola = elip(x, y - r * 0.2, r * 1.05, r) | elip(x - r * 0.55, y + r * 0.1, r * 0.7, r * 0.65) | elip(x + r * 0.5, y + r * 0.05, r * 0.75, r * 0.7)
        lado = np.clip((X - x) / r * 0.5 + (y - Y) / r * 0.35 + 0.45, 0, 1)
        folha = ruido(706 + int(x), max(1.0, r / 3)) * 0.25
        c.r(bola, np.clip(0.12 + 0.5 * lado + folha, 0, 0.999), GRAMA)
    # O rio: desce do pé da ponte de arcos, faz a curva e sai pela beira de baixo, alargando para perto.
    rio = np.zeros((H, W), bool)
    for i in range(90):
        t = i / 89
        xr = 300 - 330 * t + 30 * math.sin(t * 5.0)
        yr = 238 + 112 * t ** 1.25 + 6 * math.sin(t * 9)
        lr = 2.2 + 18 * t ** 1.3
        rio |= elip(xr, yr, lr * 1.6, lr * 0.55)
    marg = np.zeros((H, W), bool)
    for dy in (1, 2):
        marg |= np.roll(rio, dy, 0)
    marg &= ~rio
    c.r(marg, 0.5 + 0.0 * X, TERRA)
    reflexo = 0.55 + 0.25 * (ruido(707, 8, 1) - 0.5) + 0.2 * (1 - prof)
    c.r(rio, np.clip(reflexo, 0, 0.999), AGUA)
    brilho = rio & (ruido(708, 4, 1) > 0.7)
    c.m(brilho, "#b8c8d8" if PERIODO != "noite" else "#4a5e86", 0.55)
    # O morrinho distante com o fortim do punho.
    morro = elip(140, 214, 52, 22) & (Y < 214)
    c.r(morro, np.clip(0.34 + 0.35 * np.clip((X - 120) / 60, -0.5, 1) + (fbm(705, 6) - 0.5) * 0.25, 0, 0.999), GRAMA)
    marcar_sol(morro, 0.3 + 0.4 * np.clip((X - 120) / 60, 0, 1))
    return c, e


def ponte_do_punho() -> Camada:
    """A ponte de arcos que desce o vale até o fortim do punho no morrinho distante (a membrana interóssea e a
    radioulnar distal da Essex-Lopresti). Camada própria desde 10/12/2026 (retoque de leitura): menos desfocada e com
    menos névoa que o resto do vale, o parapeito com a quina de luz e o vão de cada arco bem escuro, para a ponte não
    sumir no tamanho do vídeo. Preenche PONTE_M (máscara do lugar "ponte")."""
    c = Camada()
    fx0, fx1 = 128, 150
    forte = rect(fx0, 184, fx1, 200) | rect(fx0 - 4, 192, fx1 + 4, 200)
    alvenaria(c, forte, X - fx0, Y - 184, 3, 2, 0.4 + 0.25 * (X - fx0) / 22, 706, MURO, escorrido=0.2)
    c.m(rect(fx0 + 7, 172, fx0 + 15, 184), MURO[3])
    alvenaria(c, rect(fx0 + 7, 172, fx0 + 15, 184), X, Y - 172, 3, 2, 0.45 + 0.2 * (X - fx0 - 7) / 8, 707, MURO)
    for xx in range(fx0 + 7, fx0 + 15, 3):
        c.ret(xx, 170, 2, 2, MURO[4])
    for xx in range(fx0 - 4, fx1 + 4, 3):
        c.ret(xx, 190, 2, 2, MURO[4])
    c.m(traco([(fx0 + 11, 170), (fx0 + 11, 160)]), MADEIRA[3])
    c.m(poly([(fx0 + 11, 160), (fx0 + 17, 162), (fx0 + 11, 164)]), VERDE[3])
    marcar_sol(forte | rect(fx0 + 7, 168, fx0 + 15, 184), 0.4 + 0.4 * ((X - fx0) / 22))
    # A ponte de arcos, do pé da torrinha de vigia até o fortim, encolhendo na distância: o tabuleiro, os pilares
    # com o talha-mar, e entre cada par de pilares o arco pleno (os tímpanos de pedra em cima e o vão aberto embaixo).
    pts = [(fx1 + 4, 198), (330, 214)]

    def ponto(t):
        return (pts[0][0] + (pts[1][0] - pts[0][0]) * t, pts[0][1] + (pts[1][1] - pts[0][1]) * t, 0.45 + 0.75 * t)

    for i in range(40):
        xa, ya, esc = ponto(i / 40)
        xb, yb, _ = ponto((i + 1) / 40)
        topo_a, topo_b = ya - 3 * esc, yb - 3 * esc
        tabuleiro = poly([(xa, topo_a), (xb, topo_b), (xb, topo_b + 2.4 * esc), (xa, topo_a + 2.4 * esc)])
        c.r(tabuleiro, 0.58 + 0.0 * X, MURO)
        c.m(tabuleiro & (Y >= topo_a + 2.4 * esc - 0.8), MURO[2], 0.8)         # a cornija faz sombra embaixo
    vaos = list(range(0, 40, 3))
    for k, i in enumerate(vaos):
        xa, ya, esc = ponto(i / 40)
        pe = 230 + 12 * i / 40
        lp = 2.6 * esc + 0.8
        pilar = rect(xa, ya - 0.8 * esc, xa + lp, pe)
        c.r(pilar, np.clip(0.3 + 0.2 * (X - xa) / lp, 0, 0.999), MURO)
        c.m(rect(xa, ya - 0.8 * esc, xa + 0.9, pe), MURO[6], 0.7)                # a quina de luz do pilar
        c.m(rect(xa + lp - 0.8, ya - 0.8 * esc, xa + lp, pe), MURO[0], 0.8)
        c.m(poly([(xa - 0.6, pe), (xa + lp / 2, pe - 3 * esc), (xa + lp + 0.6, pe)]), MURO[4], 0.9)   # talha-mar
        if k + 1 < len(vaos):
            xb, yb, _ = ponto(vaos[k + 1] / 40)
            x0_, x1_ = xa + lp, xb
            meio, raio = (x0_ + x1_) / 2, max(0.8, (x1_ - x0_) / 2)
            ytop = ya - 0.6 * esc + (yb - ya) * 0.5
            ra = min(raio, 4.5 * esc + 1)
            nasc = ytop + ra + 2.2 * esc                                    # a linha de nascença do arco
            vao = elip(meio, nasc, raio, ra) | rect(x0_, nasc, x1_, pe + 1)
            timpano = rect(x0_, ytop, x1_, nasc + 0.5) & ~vao
            c.r(timpano, np.clip(0.5 + 0.12 * hash2(np.floor(X), np.floor(Y), 709), 0, 0.999), MURO)
            intradorso = elip(meio, nasc, raio + 0.9, ra + 0.9) & ~elip(meio, nasc, raio, ra) & (Y < nasc)
            c.m(intradorso & (c.c[:, :, 3] > 0.5), MURO[1], 0.85)          # a aduela escura em volta do vão
            c.m(vao & (Y > nasc - ra) & (c.c[:, :, 3] < 0.5), "#0a0c14", 0.3)   # sombra no vão
    # O parapeito: quina de luz em cima do tabuleiro e a fresta escura das ameias baixas.
    for i in range(40):
        t0 = i / 40
        xa = pts[0][0] + (pts[1][0] - pts[0][0]) * t0
        ya = pts[0][1] + (pts[1][1] - pts[0][1]) * t0
        esc = 0.45 + 0.75 * t0
        c.p(xa, ya - 3 * esc, MURO[7], 0.85)
        if i % 2 == 0 and esc > 0.7:
            c.p(xa, ya - 3 * esc - 1, MURO[5], 0.9)
    PONTE_M["m"] = c.c[:, :, 3] > 0.4
    return c


# ─────────────────────────────── O morro e o fosso ───────────────────────────────
def morro() -> Camada:
    """O planalto da fortaleza: o rochedo da esquerda em estratos, o capim, a terra batida em frente às muralhas e o
    fosso com a água escura diante do portão e da torre redonda."""
    c = Camada()
    corpo = poly([(272, 360), (275, 336), (279, 314), (284, 294), (289, 276), (294, 260), (299, 248), (304, 238),
                  (309, 230), (316, 225), (640, 222), (640, 360)])
    corpo &= ~((X < 320) & (fbm(809, 3) > 0.62) & ~np.roll(np.roll(corpo, 3, 1), -2, 0))
    capim = 0.24 + 0.2 * fbm(801, 6) + 0.08 * (np.sin(X / 9 + Y / 3) > 0.6) + 0.06 * (X - 300) / 340
    c.r(corpo, np.clip(capim, 0, 0.999), GRAMA, pont=1.0)
    marcar_sol(corpo, 0.46)
    # O rochedo da esquerda: penhasco em blocos naturais de estrato inclinado, com a face da esquerda na sombra.
    rocha = corpo & (X < 336 + (Y - 230) * 0.3) & (Y > 233) & (fbm(802, 5) * 34 + X < 350 + (Y - 232) * 0.45)
    face = np.clip((X - 250) / 70, 0, 1)
    alvenaria(c, rocha, X * 0.9 + fbm(803, 6) * 9, Y + X * 0.22 + fbm(804, 5) * 4, 10, 5,
              0.14 + 0.34 * face, 805, ROCHA, escorrido=0.5)
    marcar_sol(rocha, 0.12 + 0.45 * face)
    pendente = corpo & (Y > 232) & (Y < 246) & (X > 276) & (X < 340) & (ruido(805, 1, 3) > 0.45) & ~rocha
    c.r(pendente, 0.45 + 0.0 * X, GRAMA)
    # Terra batida diante das muralhas.
    terra = corpo & (Y >= CHAO_Y - 1) & (Y < CHAO_Y + 10 + 6 * np.sin(X / 30)) & (X > 300)
    c.r(terra, np.clip(0.35 + 0.3 * fbm(806, 4), 0, 0.999), TERRA)
    marcar_sol(terra, 0.6)
    # O fosso.
    fosso = poly([(468, 236), (640, 231), (640, 270), (468, 274)])
    c.r(fosso, np.clip(0.3 + 0.25 * (Y - 236) / 38 + (ruido(807, 7, 1) - 0.5) * 0.3, 0, 0.999), AGUA)
    margem = fosso & ~np.roll(fosso, 2, 0)
    c.m(margem, ROCHA[3])
    c.m(poly([(468, 272), (640, 268), (640, 272), (468, 277)]), ROCHA[4])
    marcar_sol(fosso, 0.3)
    # Tufos de capim e flores do campo no planalto.
    g = np.random.default_rng(808)
    for _ in range(900):
        x, y = int(g.random() * 400 + 240), int(CHAO_Y + 8 + g.random() ** 0.8 * 130)
        if not corpo[min(y, H - 1), min(x, W - 1)]:
            continue
        h = 1 + int(g.random() * 3)
        c.m(traco([(x, y), (x + g.random() - 0.5, y - h)]), GRAMA[int(4 + g.random() * 3)], 0.9)
    for _ in range(160):
        x, y = int(g.random() * 380 + 260), int(CHAO_Y + 14 + g.random() * 120)
        if corpo[min(y, H - 1), min(x, W - 1)]:
            c.p(x, y, ["#e8d070", "#d8e0f0", "#c86a8a", "#f0f0e0"][int(g.random() * 4)], 0.85)
    return c


def estrada() -> Camada:
    """O caminho de terra e pedra que sobe da beira da tela até a ponte levadiça, com sulcos de roda e pedras."""
    c = Camada()
    t = np.clip((Y - PONTE[1]) / (H - PONTE[1]), 0, 1)
    meio = 521 + 70 * t ** 1.4 - 6 * np.sin(t * 3)
    larg = 9 + 46 * t
    m = (np.abs(X - meio) < larg) & (Y >= PONTE[1] - 1)
    v = 0.35 + 0.25 * fbm(901, 5) + 0.15 * (X - meio) / np.maximum(larg, 1) * 0.5
    sulco = (np.abs(np.abs(X - meio) - larg * 0.45) < 0.6 + t * 1.5)
    v = np.where(sulco, v - 0.18, v)
    c.r(m, np.clip(v, 0, 0.999), TERRA)
    marcar_sol(m, 0.62)
    g = np.random.default_rng(902)
    for _ in range(320):
        y = PONTE[1] + g.random() ** 0.8 * (H - PONTE[1])
        tt = (y - PONTE[1]) / (H - PONTE[1])
        x = 521 + 70 * tt ** 1.4 - 6 * math.sin(tt * 3) + (g.random() - 0.5) * 2 * (9 + 46 * tt) * 0.9
        r = 0.8 + tt * 2.2 * g.random()
        pedra = elip(x, y, r * 1.3, r * 0.8)
        c.r(pedra, np.clip(0.4 + 0.4 * np.clip((X - x) / (r + 0.5), -1, 1) * 0.5 + 0.1, 0, 0.999), ROCHA)
        c.m(elip(x, y + r * 0.8, r * 1.3, 0.6), "#000000", 0.35)
    beira = (np.abs(np.abs(X - meio) - larg) < 1.2) & (Y >= PONTE[1])
    c.r(beira & (ruido(903, 1, 2) > 0.35), 0.5 + 0.0 * X, GRAMA)
    return c


# ─────────────────────────────── A fortaleza ───────────────────────────────
def muralha_tras() -> Camada:
    """A muralha de trás (mais longe, mais escura), que aparece por cima da cortina e entre as torres."""
    c = Camada()
    x0, x1, topo = 318, 612, 128
    m = rect(x0, topo, x1, 200)
    alvenaria(c, m, X, Y - topo, 6, 3, 0.4 + 0.15 * (X - x0) / (x1 - x0), 1001, MURO_ESC, escorrido=0.4)
    merloes(c, x0, x1, topo - 5, 5, 5, 3, 0.45, 1002, MURO_ESC, k_sol=0.5, cornija=False)
    marcar_sol(m, 0.4)
    # uma torre quadrada de trás, à esquerda da menagem
    t = rect(396, 96, 418, 200)
    alvenaria(c, t, X, Y - 96, 5, 3, 0.36 + 0.3 * (X - 396) / 22, 1003, MURO_ESC)
    merloes(c, 395, 419, 90, 6, 4, 3, 0.5, 1004, MURO_ESC, k_sol=0.5)
    c.m(poly([(394, 90), (407, 70), (420, 90)]), ARDOSIA[2])
    c.r(poly([(407, 70), (420, 90), (407, 90)]), 0.6 + 0.0 * X, ARDOSIA)
    marcar_sol(t, 0.45)
    return c


def menagem(c: Camada, e: Camada, aceso: float) -> None:
    """A torre de menagem: contrafortes, duas fileiras de janelas em arco, o balcão de mata-cães, as ameias e o
    mastro com a bandeira da marca."""
    x0, x1, topo = MENAGEM
    corpo = rect(x0, topo, x1, CHAO_Y)
    grad = 0.42 + 0.14 * (X - x0) / (x1 - x0) - 0.08 * np.clip((Y - 180) / 50, 0, 1)
    alvenaria(c, corpo, X - x0, Y - topo, 7, 4, grad, 1101, MURO, musgo_y=CHAO_Y - 6)
    marcar_sol(corpo, 0.55 + 0.2 * (X - x0) / (x1 - x0))
    for xc in (x0, x0 + 31, x1 - 4):                     # contrafortes (pilastras de pedra)
        p = rect(xc, topo + 18, xc + 4, CHAO_Y)
        alvenaria(c, p, X, Y, 4, 4, 0.5 + 0.0 * X, 1102 + xc, MURO, escorrido=0.3)
        c.m(rect(xc + 3, topo + 18, xc + 4, CHAO_Y), MURO[1], 0.7)
        c.m(rect(xc, topo + 18, xc + 1, CHAO_Y), MURO[6], 0.5)
        marcar_sol(rect(xc + 3, topo + 18, xc + 4, CHAO_Y), 0.15)
    # Balcão de mata-cães logo abaixo das ameias.
    bal = rect(x0 - 2, topo + 4, x1 + 2, topo + 10)
    alvenaria(c, bal, X, Y - topo, 5, 3, 0.55 + 0.0 * X, 1103, MURO)
    for xm in range(x0 - 1, x1 + 1, 4):
        c.m(rect(xm + 1, topo + 10, xm + 3, topo + 13), MURO[3])
        c.p(xm + 1, topo + 10, MURO[5])
        c.m(rect(xm + 3, topo + 10, xm + 4, topo + 12), "#08080c", 0.9)
    marcar_sol(bal, 0.65)
    merloes(c, x0 - 2, x1 + 2, topo - 2, 6, 6, 3, 0.58, 1104, MURO, k_sol=0.75, cornija=False)
    for i, xj in enumerate((x0 + 10, x0 + 20, x0 + 42, x0 + 52)):
        janela(c, e, xj, topo + 30, 4, 9, aceso * (0.8 if i != 1 else 0.35))
    for i, xj in enumerate((x0 + 10, x0 + 52)):
        janela(c, e, xj, topo + 64, 4, 9, aceso * (0.9 if i == 1 else 0.5))
    seteira(c, e, x0 + 20, topo + 66, 8, 0.0)
    seteira(c, e, x0 + 43, topo + 66, 8, 0.0)
    # Mastro e bandeira.
    xm = (x0 + x1) // 2
    c.m(rect(xm, topo - 36, xm + 1, topo - 2), MADEIRA[4])
    c.p(xm, topo - 37, LATAO[6])
    rasgada = CERCO
    for yy in range(topo - 35, topo - 21):
        onda = int(2 * math.sin((yy - topo) * 0.0 + 0))
    fl = np.zeros((H, W), bool)
    for xx in range(xm + 1, xm + 24):
        dy = 2.2 * math.sin((xx - xm) / 5.0 + 0.8)
        y_a = topo - 35 + dy
        y_b = topo - 23 + dy - (xx - xm) * 0.08
        if rasgada and xx > xm + 15 and (xx % 3 == 0):
            continue
        fl |= (X == xx) & (Y >= y_a) & (Y < y_b)
    sombra = np.sin((X - xm) / 5.0 + 0.8 + 1.4)
    c.r(fl, np.clip(0.45 + 0.35 * sombra, 0, 0.999), VERDE)
    c.m(fl & ~np.roll(fl, 1, 0), OURO[4], 0.9)
    cx, cy = xm + 10, topo - 29
    for dx, dy in ((-1.8, 0), (1.8, 0), (0, -1.8), (0, 1.8)):
        c.r(((np.abs(X - cx - dx) + np.abs(Y - cy - dy + 2.2 * math.sin(10 / 5 + 0.8) * 0)) <= 1.2) & fl, 0.8 + 0.0 * X, OURO)
    marcar_sol(fl, 0.5)


def cortina_e_vigia(c: Camada, e: Camada, aceso: float) -> None:
    """A torrinha de vigia da esquerda (telhado de ardósia) e o pano de muralha até o baluarte."""
    x0, x1, topo = VIGIA
    t = rect(x0, topo, x1, CHAO_Y + 2)
    alvenaria(c, t, X - x0, Y - topo, 5, 4, 0.34 + 0.3 * (X - x0) / (x1 - x0), 1201, MURO, musgo_y=CHAO_Y - 4)
    marcar_sol(t, 0.35 + 0.35 * (X - x0) / (x1 - x0))
    merloes(c, x0 - 2, x1 + 2, topo - 6, 6, 5, 3, 0.55, 1202, MURO, k_sol=0.6)
    telhado = (np.abs(X - (x0 + x1) / 2) < (Y - (topo - 30)) * 0.62) & (Y > topo - 30) & (Y < topo - 5)
    escama = (np.floor((Y - topo) / 2) % 2) * 1.5
    v = 0.3 + 0.4 * np.clip((X - (x0 + x1) / 2) / 14, -1, 1) * 0.5 + 0.2 + ((X + escama) % 3 < 1) * -0.12
    c.r(telhado, np.clip(v, 0, 0.999), ARDOSIA)
    c.m(telhado & (Y % 2 == 0), ARDOSIA[1], 0.35)
    marcar_sol(telhado, 0.3 + 0.4 * np.clip((X - (x0 + x1) / 2) / 14, 0, 1))
    c.m(rect((x0 + x1) // 2, topo - 36, (x0 + x1) // 2 + 1, topo - 29), FERRO[4])
    janela(c, e, x0 + 10, topo + 22, 4, 8, aceso * 0.9)
    seteira(c, e, x0 + 12, topo + 60, 7, 0)
    # A cortina.
    cx0, cx1, ctopo = x1, 404, 156
    pano = rect(cx0, ctopo, cx1, CHAO_Y + 1)
    alvenaria(c, pano, X, Y - ctopo, 7, 4, 0.4 + 0.12 * (X - cx0) / (cx1 - cx0), 1203, MURO, musgo_y=CHAO_Y - 5)
    marcar_sol(pano, 0.55)
    merloes(c, cx0, cx1, ctopo - 7, 7, 6, 4, 0.56, 1204, MURO, k_sol=0.7)
    for xs in (344, 372):
        seteira(c, e, xs, 178, 9, 0)
    tocha(c, e, 358, 186, 1.0)
    estandarte(c, 384, 168, 10, 30, 1205, rasgado=CERCO)


def baluarte(c: Camada, e: Camada) -> None:
    """O baluarte em bico (o coronoide): duas faces em perspectiva que se encontram numa aresta voltada para a gente,
    cantaria seguindo a fiada de cada face, talude no pé, ameias em degrau e o estandarte na face ao sol. Na versão do
    cerco, a ponta do bico está partida e o entulho rolou até o pé."""
    ax = BICO
    topo_e = lambda x: 172 + (x - 402) * 0.2
    base_e = lambda x: 234 + (x - 402) * 0.56
    topo_d = lambda x: 182 - (x - ax) * 0.2
    base_d = lambda x: 262 - (x - ax) * 0.56
    fe = poly([(402, 172), (ax, 182), (ax, 262), (402, 234)])
    fd = poly([(ax, 182), (502, 172), (502, 234), (ax, 262)])
    te, be = topo_e(X), base_e(X)
    td, bd = topo_d(X), base_d(X)
    Ve = (Y - te) / np.maximum(be - te, 1) * 76
    Vd = (Y - td) / np.maximum(bd - td, 1) * 76
    # Retoque de leitura (10/12/2026): a face da esquerda bem mais escura que a da direita, para o bico ler como uma
    # quina que avança para a gente, e não como um pano reto.
    alvenaria(c, fe, (X - 402) * 1.15, Ve, 7, 4, 0.16 + 0.08 * (X - 402) / 50, 1301, MURO, musgo_y=None)
    alvenaria(c, fd, (X - ax) * 1.15, Vd, 7, 4, 0.66 - 0.08 * (X - ax) / 50, 1302, MURO)
    marcar_sol(fe, 0.06)
    marcar_sol(fd, 0.92)
    # Talude (rampa de pedra no pé) e a quina viva da aresta.
    tal_e = fe & (Ve > 60)
    tal_d = fd & (Vd > 60)
    c.m(tal_e, MURO[1], 0.45)
    c.m(tal_d, MURO[6], 0.25)
    # O cordão: moldura redonda de pedra clara que corre em V pelas duas faces, no alto do talude, e desenha o bico.
    for f, V, claro in ((fe, Ve, False), (fd, Vd, True)):
        cordao = f & (V > 57.5) & (V < 61.5)
        c.r(cordao, np.where(V < 59.5, 0.72 if claro else 0.42, 0.5 if claro else 0.2) + 0.0 * X, MURO, pont=0.3)
        c.m(f & (V >= 61.5) & (V < 63), "#050507", 0.45)        # a sombra do cordão no talude
    # A quina viva: pedras de canto em cunha (cunhal), alternando longa e curta, claras do lado do sol.
    for k_, y_ in enumerate(range(184, 262, 6)):
        larg = 4 if k_ % 2 == 0 else 2.5
        cun_d = fd & (X >= ax) & (X < ax + larg) & (Y >= y_) & (Y < y_ + 5)
        cun_e = fe & (X < ax) & (X >= ax - larg * 0.6) & (Y >= y_) & (Y < y_ + 5)
        c.r(cun_d, 0.9 + 0.0 * X, MURO, pont=0.2)
        c.r(cun_e, 0.34 + 0.0 * X, MURO, pont=0.2)
        c.m((cun_d | cun_e) & (Y == y_), "#050507", 0.7)
    aresta = (np.abs(X - ax - 0.2) < 0.7) & (Y > 180) & (Y < 263)
    c.m(aresta, MURO[7], 0.95)
    c.m((np.abs(X - ax + 1) < 0.5) & (Y > 180) & (Y < 263), "#08080c", 0.55)
    # Musgo e escorridos no pé das duas faces.
    for f, V in ((fe, Ve), (fd, Vd)):
        mg = f & (V > 66) & (fbm(1303, 4) > 0.52)
        c.r(mg, 0.35 + 0.3 * fbm(1304, 3), GRAMA, a=0.8)
    # Ameias em degrau seguindo o topo de cada face.
    for x in range(404, 500, 9):
        if abs(x + 2.5 - ax) < 4:
            continue
        lado_d = x > ax
        tt = topo_d(x + 3) if lado_d else topo_e(x + 3)
        mer = rect(x, tt - 7, x + 6, tt + 1)
        c.r(mer, (0.62 if lado_d else 0.3) + 0.0 * X, MURO)
        c.m(mer & (Y < tt - 6), MURO[7 if lado_d else 4], 0.8)
        c.m(mer & (X == x + 5), MURO[2], 0.6)
        marcar_sol(mer, 0.8 if lado_d else 0.15)
    guarita = rect(ax - 4, 168, ax + 5, 184)                     # guarita na ponta do bico
    alvenaria(c, guarita, X, Y - 168, 3, 3, 0.45 + 0.25 * (X > ax), 1305, MURO)
    c.m(poly([(ax - 6, 168), (ax + 0.5, 158), (ax + 7, 168)]), ARDOSIA[3])
    c.r(poly([(ax + 0.5, 158), (ax + 7, 168), (ax + 0.5, 168)]), 0.7 + 0.0 * X, ARDOSIA)
    c.m(rect(ax - 1, 172, ax + 2, 179), "#07070a")
    marcar_sol(guarita, 0.5)
    estandarte(c, 474, 190, 11, 34, 1306, rasgado=CERCO)
    for xs, ys in ((420, 200), (432, 210)):
        seteira(c, e, xs, ys, 8, 0)
    if CERCO:
        # A ponta do bico partida: um rombo irregular no alto da aresta, com o miolo de pedra e as bordas lascadas.
        rombo = poly([(ax - 22, 177), (ax - 12, 180), (ax - 6, 190), (ax + 3, 186), (ax + 12, 192), (ax + 20, 180),
                      (ax + 26, 178), (ax + 18, 206), (ax + 8, 214), (ax - 2, 222), (ax - 10, 210), (ax - 18, 198)])
        rombo &= ~(fbm(1307, 2) > 0.8)
        topo_rombo = rombo & ~np.roll(rombo, 5, 0)          # só a crista de cima fica aberta (o recorte contra o céu)
        c.c[topo_rombo] = 0
        borda = np.zeros((H, W), bool)
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, 1)):
            borda |= np.roll(np.roll(rombo, dy, 0), dx, 1)
        borda &= ~rombo & (fe | fd)
        c.r(borda, 0.25 + 0.4 * ruido(1308, 1), MURO)
        miolo = rombo & ~topo_rombo
        c.r(miolo, np.clip(0.1 + 0.22 * fbm(1309, 2) + 0.12 * (X > ax), 0, 0.999), MURO)
        c.m(miolo & ~np.roll(miolo, 1, 0), MURO[6], 0.7)                    # a quina de cima da fratura pega luz
        for k in range(40):       # pedras soltas no miolo
            g = np.random.default_rng(1310 + k)
            x, y = ax - 14 + g.random() * 28, 198 + g.random() * 20
            if rombo[int(y), int(x)]:
                c.r(elip(x, y, 1.6, 1.1), 0.3 + 0.5 * g.random() + 0.0 * X, MURO)
        marcar_sol(rombo, 0.3)


def entulho() -> Camada:
    """O monte de blocos que rolou do bico até o pé do baluarte (só no cerco), com poeira assentada."""
    c = Camada()
    if not CERCO:
        return c
    g = np.random.default_rng(1401)
    c.r(elip(BICO - 2, 266, 30, 8) & (Y < 270), np.clip(0.3 + 0.3 * fbm(1402, 3), 0, 0.999), TERRA, a=0.9)
    for k in range(70):
        x = BICO - 26 + g.random() * 50
        y = 252 + g.random() ** 0.7 * 18 + abs(x - BICO) * -0.08
        w, h = 2 + g.random() * 4, 1.5 + g.random() * 2.5
        rot = g.random() * 0.6 - 0.3
        pts = [(x - w, y - h + rot * w), (x + w, y - h - rot * w), (x + w, y + h - rot * w), (x - w, y + h + rot * w)]
        b = poly(pts)
        c.r(b, np.clip(0.35 + 0.35 * np.clip((X - x) / w, -1, 1) * 0.5 + 0.15 * g.random(), 0, 0.999), MURO)
        c.m(b & (Y < y - h + 1 + rot * (x - X)), MURO[6], 0.6)
        marcar_sol(b, 0.55 + 0.3 * np.clip((X - x) / w, -1, 1))
    return c


def portao(c: Camada, e: Camada, aceso: float) -> np.ndarray:
    """A casa do portão: o arco com aduelas, a grade levadiça meio erguida, o mata-cães, a ponte levadiça de tábuas
    com cintas de ferro e as duas correntes (os colaterais; no cerco, a da esquerda partida). Devolve a máscara do
    vão (para a luz de dentro)."""
    x0, x1, topo = PORTAO
    corpo = rect(x0, topo, x1, CHAO_Y + 1)
    alvenaria(c, corpo, X - x0, Y - topo, 6, 4, 0.48 + 0.16 * (X - x0) / (x1 - x0), 1501, MURO, musgo_y=CHAO_Y - 4)
    marcar_sol(corpo, 0.6 + 0.2 * (X - x0) / (x1 - x0))
    for xt in (x0 - 3, x1 - 5):                                    # torreões do portão
        t = rect(xt, topo - 10, xt + 8, CHAO_Y + 1)
        alvenaria(c, t, X, Y - topo, 4, 4, 0.5 + 0.25 * ((X - xt) / 8), 1502 + xt, MURO)
        c.m(rect(xt + 7, topo - 10, xt + 8, CHAO_Y + 1), MURO[2], 0.7)
        merloes(c, xt - 1, xt + 9, topo - 16, 6, 3, 2, 0.6, 1503 + xt, MURO, k_sol=0.75, cornija=False)
        marcar_sol(t, 0.65)
    merloes(c, x0 + 5, x1 - 5, topo - 6, 6, 5, 3, 0.56, 1504, MURO, k_sol=0.7)
    for xm in range(x0 + 6, x1 - 6, 4):                             # mata-cães sobre o arco
        c.m(rect(xm, 160, xm + 3, 166), MURO[5])
        c.m(rect(xm, 165, xm + 3, 166), "#08080a", 0.9)
    va0, va1, vat = VAO
    raio = (va1 - va0) / 2
    vao = (rect(va0, vat + raio, va1, CHAO_Y + 1) | elip((va0 + va1) / 2 - 0.5, vat + raio, raio, raio)) & (Y >= vat)
    aduela = (elip((va0 + va1) / 2 - 0.5, vat + raio, raio + 3, raio + 3) & (Y < vat + raio + 1)) & ~vao
    ang = np.arctan2(Y - (vat + raio), X - ((va0 + va1) / 2 - 0.5))
    c.r(aduela, np.clip(0.62 + 0.12 * np.sin(ang * 9) + 0.1 * (X > (va0 + va1) / 2), 0, 0.999), MURO)
    c.m(aduela & (np.abs(np.sin(ang * 9)) > 0.93), MURO[2], 0.8)
    c.m(elip((va0 + va1) / 2 - 0.5, vat - 1, 2, 2.2), MURO[7])                         # fecho do arco
    c.m(vao, "#050507")
    fundo = vao & (Y > vat + 8)
    c.r(fundo, np.clip(0.15 + 0.2 * (1 - np.abs(X - 521) / 12), 0, 0.999), TERRA)
    if aceso > 0:
        e.m(vao & (Y > vat + 16), "#ff8a3a", np.clip((Y - vat - 16) / 26, 0, 1) * 0.5 * aceso)
        e.m(vao & (Y > vat + 26) & (np.abs(X - 521) < 5), "#ffc070", 0.35 * aceso)
    grade = vao & (Y < vat + 16)
    gx = grade & ((X - va0) % 4 == 1)
    gy = grade & ((Y - vat) % 4 == 3)
    c.m(gx | gy, FERRO_C[4])
    c.m(grade & (Y >= vat + 15) & ((X - va0) % 4 == 1), FERRO_C[6])
    marcar_sol(vao, 0.1)
    # A ponte levadiça baixada.
    y0, y1 = PONTE
    tab = poly([(va0, y0), (va1, y0), (va1 + 8, y1), (va0 - 8, y1)])
    yy = (Y - y0) / (y1 - y0)
    xl = va0 + (va0 - 8 - va0) * yy
    xr = va1 + 8 * yy
    u = (X - xl) / np.maximum(xr - xl, 1)
    tabua = np.floor(u * 7)
    v = 0.38 + 0.24 * hash2(tabua, 1, 1505) + 0.12 * yy - 0.15 * ((u * 7 - tabua) < 0.12)
    c.r(tab, np.clip(v, 0, 0.999), CARVALHO)
    for fy in (0.25, 0.7):
        cinta = tab & (np.abs(yy - fy) < 0.035)
        c.r(cinta, 0.55 + 0.0 * X, FERRO)
    c.m(poly([(va0 - 8, y1), (va1 + 8, y1), (va1 + 8, y1 + 2), (va0 - 8, y1 + 2)]), CARVALHO[1])
    marcar_sol(tab, 0.7)
    # As correntes: a do lado da torre (à direita) é a de fora, o colateral lateral; no cerco é ela que parte.
    CORRENTES["corrente-dentro"] = corrente(c, (x0 + 3, 150), (va0 - 7, y1 - 1))
    CORRENTES["corrente-fora"] = corrente(c, (x1 - 3, 150), (va1 + 7, y1 - 1), partida=0.34 if CERCO else 1.0)
    for xa in (x0 + 3, x1 - 3):     # a argola de latão presa no muro, com a chapa de ferro e dois cravos
        chapa = rect(xa - 3, 143, xa + 4, 148)
        c.r(chapa, 0.35 + 0.0 * X, FERRO)
        c.p(xa - 2, 144, LATAO[5])
        c.p(xa + 2, 144, LATAO[5])
        arg = elip(xa + 0.5, 149, 2.4, 2.0) & ~elip(xa + 0.5, 149, 1.0, 0.8)
        c.r(arg, np.clip(0.5 + 0.35 * np.clip((X - xa) / 2, -1, 1), 0, 0.999), LATAO, pont=0.4)
        c.p(xa + 1.5, 147.5, LATAO[6])
        for nome in CORRENTES:
            if abs(xa - (x0 + 3 if nome == "corrente-dentro" else x1 - 3)) < 1:
                CORRENTES[nome] = CORRENTES[nome] | chapa | arg
    return vao


def torre_redonda(c: Camada, e: Camada, aceso: float) -> None:
    """A torre redonda (a cabeça do rádio): fuste cilíndrico com a cantaria curva, talude no pé, a cinta de ferro com
    rebites em volta (o ligamento anular), janelas, ameias em volta e o telhado cônico de ardósia com o pináculo e a
    flâmula. No cerco: sem telhado, o topo quebrado e chamuscado, a rachadura e a cinta de ferro rompida."""
    cx, r, topo, base = TORRE
    nx = np.clip((X - cx) / r, -1, 1)
    nz = np.sqrt(np.clip(1 - nx ** 2, 0, 1))
    k = np.clip(nx * 0.68 + nz * 0.45, -1, 1)
    U = np.arcsin(nx) * r * 1.1
    topo_v = np.full((H, W), float(topo), np.float32)
    if CERCO:
        topo_v = topo + 8 + 14 * ruido(1601, 3, 1) + 6 * np.abs(np.sin(X / 4.0))
    fuste = (np.abs(X - cx) <= r) & (Y >= topo_v) & (Y < base)
    pe_r = r + 4 * np.clip((Y - (base - 14)) / 14, 0, 1)
    talude = (np.abs(X - cx) <= pe_r) & (Y >= base - 14) & (Y < base + 1)
    alvenaria(c, fuste | talude, U, Y - topo, 7, 4, 0.3 + 0.42 * k, 1602, MURO, musgo_y=base - 6)
    marcar_sol(fuste | talude, np.clip(0.15 + 0.8 * k, 0, 1))
    c.m(talude & (np.abs(Y - (base - 14)) < 0.7), MURO[6], 0.6)
    # Janelas (só as do lado da frente).
    for ang, yj, ac in ((0.35, 118, 0.9), (-0.25, 176, 0.5), (0.55, 196, 0.75)):
        xj = cx + r * math.sin(ang)
        if CERCO and yj < 130:
            continue
        janela(c, e, int(xj - 1), yj, 3, 7, aceso * ac)
    seteira(c, e, int(cx - 4), 205, 8, 0)
    # A cinta de ferro: o anel (retoque de leitura de 10/12/2026: mais alta, ferro claro, dois aros de latão, rebites
    # grandes, brilho especular na frente e a sombra que ela joga na pedra logo abaixo; antes sumia no tamanho do vídeo).
    AL = 8
    curva = 1.6 * (1 - nz)                                          # a cinta acompanha o cilindro: desce nas bordas
    yc = Y - ANEL_Y - curva
    cinta = (np.abs(X - cx) <= r + 1.6) & (yc >= 0) & (yc < AL)
    sombra_c = (np.abs(X - cx) <= r) & (yc >= AL) & (yc < AL + 3) & fuste
    if CERCO:
        gap = (X > cx + r * math.sin(0.28)) & (X < cx + r * math.sin(0.72))
        cinta &= ~gap
        sombra_c &= ~gap
    c.m(sombra_c, "#050507", 0.55)
    c.m(sombra_c & (yc < AL + 1), "#050507", 0.35)
    esp = np.exp(-((nx - 0.42) / 0.16) ** 2)                        # o brilho especular do ferro virado para a luz
    vk = 0.3 + 0.42 * np.clip(k, -0.2, 1) + 0.3 * esp - 0.08 * (np.abs(yc - AL / 2) > 2.5)
    c.r(cinta, np.clip(vk, 0, 0.999), FERRO_C, pont=0.4)
    for y_aro in (0, AL - 1):                                       # os aros de latão, em cima e embaixo
        aro = cinta & (np.floor(yc) == y_aro)
        c.r(aro, np.clip(0.35 + 0.5 * np.clip(k, 0, 1) + 0.2 * esp, 0, 0.999), LATAO, pont=0.4)
    c.m(cinta & (np.floor(yc) == AL - 1) & (nx < -0.2), FERRO[1], 0.6)
    c.m(cinta & (np.abs(X - cx) > r + 0.6), "#050507", 0.8)       # o perfil da cinta saindo do fuste
    CINTA_M["m"] = cinta | sombra_c
    marcar_sol(cinta, np.clip(0.25 + 0.8 * k, 0, 1))
    for a in np.linspace(-1.3, 1.3, 13):
        xr = cx + (r + 0.4) * math.sin(a)
        if CERCO and math.sin(0.28) * r < xr - cx < math.sin(0.72) * r:
            continue
        yr = ANEL_Y + 1.6 * (1 - math.cos(a)) + AL / 2 - 0.5
        claro = math.sin(a) > -0.2
        c.m(elip(xr, yr, 1.1, 1.1), LATAO[5] if claro else LATAO[2])
        c.p(xr - 0.4, yr - 0.6, LATAO[6] if claro else LATAO[4])
        c.p(xr + 0.8, yr + 0.9, FERRO[0])
    if CERCO:     # a ponta solta da cinta, torta para fora e para baixo
        xa = cx + r * math.sin(0.72)
        tubo(c, [(xa, ANEL_Y + 2), (xa + 4, ANEL_Y + 6), (xa + 7, ANEL_Y + 13), (xa + 8, ANEL_Y + 21)], 2.2, FERRO_C, r1=1.4)
        for t_ in (0.3, 0.6):
            c.p(xa + 4 + t_ * 4, ANEL_Y + 7 + t_ * 10, LATAO[5])
        marca = (np.abs(X - cx) <= r) & (yc >= 0) & (yc < AL) & (X > cx + r * math.sin(0.28)) & (X < cx + r * math.sin(0.72))
        c.m(marca, MURO[6], 0.55)                                            # a pedra clara onde a cinta estava
        for xf in (cx - 12, cx - 2, cx + 8, cx + 16):                         # o fogo no coroamento destelhado
            yf = float(topo_v[int(topo + 20), int(xf)]) + 2
            e.m(elip(xf, yf - 3, 2.4, 4.5), "#ff6a20", 1.0)
            e.m(elip(xf, yf - 2, 1.4, 3.0), "#ffb040", 1.0)
            e.m(elip(xf, yf - 1, 0.7, 1.4), "#fff0c0", 1.0)
        xb = cx + r * math.sin(0.28)
        tubo(c, [(xb, ANEL_Y + 2), (xb + 1, ANEL_Y + 7), (xb - 1, ANEL_Y + 11)], 1.5, FERRO_C, r1=1.1)
        racha = [(cx + 6, topo + 18), (cx + 4, topo + 26), (cx + 8, topo + 34), (cx + 5, topo + 42), (cx + 9, ANEL_Y),
                 (cx + 7, ANEL_Y + 14), (cx + 11, ANEL_Y + 24), (cx + 9, ANEL_Y + 34)]
        c.m(traco(racha, 1) & fuste, "#050507")
        c.m(traco([(p[0] + 1, p[1] + 1) for p in racha], 1) & fuste, MURO[6], 0.5)
        chamusco = fuste & (Y < topo_v + 12) & (fbm(1603, 3) > 0.45)
        c.m(chamusco, "#0c0a0a", 0.75)
        for k_ in range(26):        # blocos quebrados no coroamento
            g = np.random.default_rng(1604 + k_)
            x = cx - r + g.random() * 2 * r
            y = float(topo_v[int(topo + 20), int(np.clip(x, 0, W - 1))]) + g.random() * 3
            c.r(elip(x, y, 2.2, 1.4), 0.3 + 0.5 * g.random() + 0.0 * X, MURO)
        return
    # Ameias em volta do topo (só as da frente aparecem, encurtadas pela curva).
    c.r((np.abs(X - cx) <= r + 2) & (Y >= topo - 2) & (Y < topo + 1), np.clip(0.4 + 0.4 * k, 0, 0.999), MURO)
    for a in np.linspace(-1.3, 1.3, 11):
        xa = cx + (r + 2) * math.sin(a)
        larg = 3.4 * math.cos(a) + 0.6
        m = rect(xa - larg / 2, topo - 8, xa + larg / 2, topo - 1)
        c.r(m, np.clip(0.3 + 0.45 * math.sin(a) * 0.68 + 0.25 * math.cos(a) + 0.0 * X, 0, 0.999), MURO)
        c.m(m & (Y == topo - 8), MURO[7], 0.5)
        marcar_sol(m, float(np.clip(0.2 + 0.7 * math.sin(a) + 0.2, 0, 1)))
    # Telhado cônico.
    apice = topo - 50
    meia = (r + 6) * np.clip((Y - apice) / (topo - 4 - apice), 0, 1)
    teto = (np.abs(X - cx) <= meia) & (Y >= apice) & (Y < topo - 3)
    tnx = np.clip((X - cx) / np.maximum(meia, 0.5), -1, 1)
    tk = tnx * 0.7 + 0.35
    fila = np.floor((Y - apice) / 2.6)
    esc_u = (np.arcsin(tnx) * 6 + (fila % 2) * 0.5)
    escama = (esc_u - np.floor(esc_u)) < 0.16
    v = 0.3 + 0.42 * tk - 0.16 * escama + 0.08 * ((Y - apice - fila * 2.6) < 0.9) + (hash2(np.floor(esc_u), fila, 1605) - 0.5) * 0.12
    c.r(teto, np.clip(v, 0, 0.999), ARDOSIA)
    beiral = teto & (Y >= topo - 5)
    c.m(beiral, ARDOSIA[1], 0.8)
    marcar_sol(teto, np.clip(0.15 + 0.8 * (tnx * 0.6 + 0.4), 0, 1))
    for yy in (apice + 16, apice + 30):    # águas-furtadas (janelinhas no telhado)
        xx = cx + 5 if yy < apice + 20 else cx - 8
        c.m(poly([(xx - 3, yy + 5), (xx, yy), (xx + 3, yy + 5)]), ARDOSIA[4])
        c.m(rect(xx - 2, yy + 5, xx + 2, yy + 9), MURO[4])
        c.m(rect(xx - 1, yy + 6, xx + 1, yy + 9), "#07070a")
        if aceso > 0:
            e.m(rect(xx - 1, yy + 6, xx + 1, yy + 9), "#ffb050", aceso * 0.7)
    c.m(rect(cx, apice - 10, cx + 1, apice + 1), FERRO[5])
    c.m(elip(cx + 0.5, apice - 4, 1.4, 1.4), LATAO[4])
    fl = poly([(cx + 1, apice - 10), (cx + 14, apice - 7), (cx + 1, apice - 5)])
    c.r(fl, np.clip(0.4 + 0.3 * np.sin((X - cx) / 3), 0, 0.999), VERDE)
    c.m(fl & (Y <= apice - 9), OURO[4])
    marcar_sol(fl, 0.6)


def cortina_direita(c: Camada, e: Camada) -> None:
    x0, x1, topo = 612, 640, 160
    m = rect(x0, topo, x1, CHAO_Y + 1)
    alvenaria(c, m, X, Y - topo, 7, 4, 0.56 + 0.0 * X, 1701, MURO, musgo_y=CHAO_Y - 5)
    marcar_sol(m, 0.7)
    merloes(c, x0, x1 + 4, topo - 7, 7, 6, 4, 0.6, 1702, MURO, k_sol=0.75)
    tocha(c, e, 624, 184, 1.0)
    m2 = rect(542, 150, 556, CHAO_Y + 1)       # pano curto entre o portão e a torre
    alvenaria(c, m2, X, Y - 150, 6, 4, 0.5 + 0.0 * X, 1703, MURO)
    merloes(c, 542, 557, 143, 7, 5, 3, 0.55, 1704, MURO, k_sol=0.7)
    marcar_sol(m2, 0.6)


def obras() -> Camada:
    """Só no cerco: o andaime de madeira amarrado na face em sombra do baluarte (pontaletes, travessas, diagonais e
    tábuas), as cordas, e o guindaste de pau em cima da cortina subindo um bloco de pedra num estropo."""
    c = Camada()
    if not CERCO:
        return c
    for xp in (408, 422, 436):
        tubo(c, [(xp, 168), (xp, 250 - (xp - 402) * 0.0)], 0.9, MADEIRA, r1=0.9)
    for yl in (188, 204, 220, 236):
        tubo(c, [(405, yl), (440, yl + 2)], 0.8, MADEIRA)
        tab = rect(405, yl - 2, 441, yl - 0.5)
        c.r(tab, np.clip(0.45 + 0.2 * hash2(np.floor(X / 6), yl, 1801), 0, 0.999), CARVALHO)
        for xp in (408, 422, 436):
            c.m(rect(xp - 1, yl - 1, xp + 2, yl + 1), "#6a5a3a", 0.8)     # amarração de corda
    for (xa, ya), (xb, yb) in (((408, 204), (422, 188)), ((422, 220), (436, 204)), ((408, 236), (422, 220))):
        tubo(c, [(xa, ya), (xb, yb)], 0.6, MADEIRA)
    # O guindaste: mastro na cortina, a lança inclinada, o cabo e o bloco suspenso.
    tubo(c, [(392, 152), (392, 100)], 1.3, MADEIRA, r1=1.1)
    tubo(c, [(392, 104), (440, 90)], 1.0, MADEIRA, r1=0.8)
    tubo(c, [(392, 128), (414, 98)], 0.7, MADEIRA)
    c.m(traco([(392, 100), (440, 90)]), "#8a7a5a", 0.5)
    c.m(traco([(439, 91), (439, 150)]), "#b8a882", 0.9)
    c.m(elip(439, 91, 1.6, 1.6), FERRO[4])
    bloco = rect(434, 152, 445, 160)
    alvenaria(c, bloco, X, Y - 152, 6, 4, 0.55 + 0.25 * (X > 439), 1802, MURO, escorrido=0)
    c.m(traco([(439, 150), (434, 153)]) | traco([(439, 150), (444, 153)]), "#b8a882", 0.9)
    c.m(elip(392, 124, 3, 3) & ~elip(392, 124, 1.5, 1.5), CARVALHO[4])        # roda do sarilho
    marcar_sol(c.c[:, :, 3] > 0.5, 0.55)
    return c


def frente() -> Camada:
    """Primeiro plano (desfocado na montagem): a rocha grande do canto esquerdo, capim alto e flores, e à direita
    as touceiras da beira do caminho."""
    c = Camada()
    rocha = poly([(0, 330), (24, 322), (52, 328), (74, 346), (80, 360), (0, 360)])
    c.r(rocha, np.clip(0.25 + 0.3 * np.clip((X - 10) / 60, 0, 1) + 0.15 * fbm(1901, 4), 0, 0.999), ROCHA)
    g = np.random.default_rng(1902)
    for _ in range(300):
        x = g.random() * 170 if g.random() < 0.55 else 570 + g.random() * 70
        y = 340 + g.random() * 22
        h = 6 + g.random() * 20
        c.m(traco([(x, y), (x + (g.random() - 0.5) * 8, y - h)]), GRAMA[int(2 + g.random() * 4)], 0.95)
    for _ in range(30):
        x, y = g.random() * 190, 318 + g.random() * 34
        c.m(elip(x, y, 1.4, 1.2), ["#e8d070", "#c86a8a", "#e0e4f0"][int(g.random() * 3)], 0.9)
    return c


def fumaca() -> np.ndarray:
    """Só no cerco: a coluna de fumaça que sobe da torre redonda e se espalha com o vento (alfa 0..1, em 1x)."""
    if not CERCO:
        return np.zeros((H, W), np.float32)
    cx, r, topo, _ = TORRE
    alt = np.clip((topo + 10 - Y) / 120, 0, 1)
    meio = cx - 30 * alt ** 1.6 + 8 * np.sin(alt * 6)
    larg = 6 + 40 * alt
    perfil = np.exp(-((X - meio) / larg) ** 2) * (Y < topo + 14) * (1 - alt * 0.6)
    tufos = fbm(2001, 9, 4)
    return np.clip(perfil * (0.7 + 1.1 * tufos) - 0.1, 0, 0.92).astype(np.float32)


def acampamento() -> tuple[Camada, Camada]:
    """Só no cerco: as tendas e as fogueiras do cerco no vale (longe, pequenas)."""
    c, e = Camada(), Camada()
    if not CERCO:
        return c, e
    for x, y in ((70, 236), (96, 240), (190, 238), (226, 244)):
        tenda = (np.abs(X - x) < (Y - (y - 7)) * 0.8) & (Y > y - 7) & (Y < y)
        c.r(tenda, np.clip(0.45 + 0.3 * (X > x), 0, 0.999), rampa(["#2a2418", "#3e3624", "#585034", "#7a6e4c"]))
        c.m(tenda & (np.abs(X - x) < 0.6) & (Y > y - 3), "#0a0806")
    for x, y in ((84, 244), (208, 246)):
        e.m(elip(x, y - 1, 1.2, 2.0), "#ff8a30", 1.0)
        e.p(x, y - 1, "#ffe0a0", 1.0)
    return c, e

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


def sombra_projetada(estrutura: np.ndarray, chao: np.ndarray, sx: float, sy: float, passos: int) -> np.ndarray:
    """Sombra das muralhas no chão: o pixel do chão está na sombra se, andando na direção do sol, bate numa
    estrutura. Queda suave na ponta (penumbra)."""
    som = np.zeros((H, W), np.float32)
    for k in range(1, passos + 1):
        dx, dy = int(round(k * sx)), int(round(k * sy))
        desl = np.roll(np.roll(estrutura, dy, 0), -dx, 1)
        if dx > 0:
            desl[:, W - dx:] = 0
        som = np.maximum(som, desl * (1 - 0.5 * (k / passos) ** 2))
    return som * chao


def raios_de_sol(fonte: np.ndarray, sx: float, sy: float, n: int = 48, decai: float = 0.965) -> np.ndarray:
    """Raios crepusculares: desfoque radial (em 1/4 da tela) da claridade do céu aberto, a partir do sol."""
    q = 4
    hh, ww = H * ESC // q, W * ESC // q
    src = np.asarray(Image.fromarray(fonte).resize((ww, hh), Image.BILINEAR), np.float32)
    yy, xx = np.mgrid[0:hh, 0:ww].astype(np.float32)
    cx, cy = sx * ESC / q, sy * ESC / q
    acc = np.zeros_like(src)
    peso = 1.0
    for i in range(n):
        s = 1 - i * 0.012
        px = np.clip((cx + (xx - cx) * s).astype(np.int32), 0, ww - 1)
        py = np.clip((cy + (yy - cy) * s).astype(np.int32), 0, hh - 1)
        acc += src[py, px] * peso
        peso *= decai
    acc /= n
    return np.asarray(Image.fromarray(acc).resize((W * ESC, H * ESC), Image.BILINEAR), np.float32)


def pintar(aceso: float, fogo: float) -> dict:
    """Pinta todas as camadas da fortaleza (sem luz) e preenche QUEM, o mapa de qual lugar ficou à vista em cada pixel
    (índice em LUGARES; -1 = nenhum), na ordem em que as camadas se cobrem na montagem."""
    global SOL, QUEM
    SOL = np.zeros((H, W), np.float32)
    L = {}
    L["vale"], L["e_vale"] = vale()
    L["ponte"] = ponte_do_punho()
    L["acamp"], L["e_acamp"] = acampamento()
    L["morro"] = morro()
    L["estrada"] = estrada()
    L["tras"] = muralha_tras()
    c_forte, e_forte = Camada(), Camada()
    q_forte = np.full((H, W), -1, np.int16)

    def etapa(nome, f, *args):
        antes = c_forte.c.copy()
        f(c_forte, e_forte, *args)
        mud = (np.abs(c_forte.c - antes).max(2) > 1e-5) & (c_forte.c[:, :, 3] > 0.35)
        q_forte[mud] = LUGARES.index(nome) if nome else -1
        return mud

    etapa("menagem", menagem, aceso)
    etapa(None, cortina_e_vigia, aceso)
    etapa(None, cortina_direita)
    etapa("portao", portao, aceso)
    for nome, m in CORRENTES.items():
        q_forte[m & (c_forte.c[:, :, 3] > 0.35)] = LUGARES.index(nome)
    mud = etapa("torre", torre_redonda, aceso)
    q_forte[CINTA_M["m"] & mud] = LUGARES.index("cinta")
    etapa(None, braseiro, 494, 284, fogo)
    etapa(None, braseiro, 550, 282, fogo)
    L["forte"], L["e_forte"] = c_forte, e_forte
    L["bal"], L["e_bal"] = Camada(), Camada()
    baluarte(L["bal"], L["e_bal"])
    L["ent"] = entulho()
    L["obras"] = obras()
    L["frente"] = frente()
    # O mapa final, na ordem da montagem (o que vem depois cobre o que veio antes).
    q = np.full((H, W), -1, np.int16)
    q[PONTE_M["m"]] = LUGARES.index("ponte")
    for nome in ("acamp", "morro", "estrada"):
        q[L[nome].c[:, :, 3] > 0.5] = -1
    q[L["tras"].c[:, :, 3] > 0.5] = LUGARES.index("muralha-tras")
    vis = c_forte.c[:, :, 3] > 0.5
    q[vis] = q_forte[vis]
    q[L["bal"].c[:, :, 3] > 0.5] = LUGARES.index("baluarte")
    q[L["ent"].c[:, :, 3] > 0.5] = LUGARES.index("baluarte")
    q[L["frente"].c[:, :, 3] > 0.5] = -1
    QUEM = q
    return L


def mascaras() -> None:
    """Uma máscara em escala de cinza 1920 x 1080 por lugar (borda suave), para o motor acender (tela.FORT_LUGARES).
    A torre inclui a cinta; a cinta sai também sozinha (o ligamento anular)."""
    from scipy import ndimage
    nome_base = "fortaleza-cerco" if CERCO else "fortaleza"
    pintar(0.0, 0.0)
    for i, nome in enumerate(LUGARES):
        m = (QUEM == i)
        if nome == "torre":
            m = m | (QUEM == LUGARES.index("cinta"))
        m = m.astype(np.float32)
        borda = ndimage.binary_dilation(m > 0) & (QUEM < 0)        # engorda 1 px sobre o contorno, sem invadir
        m = np.maximum(m, borda.astype(np.float32))
        big = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).resize((W * ESC, H * ESC), Image.BILINEAR),
                         np.float32)
        big = ndimage.gaussian_filter(big, 1.6)
        arq = PASTA / f"{nome_base}-mascara-{nome}.png"
        Image.fromarray(np.clip(big, 0, 255).astype(np.uint8), "L").save(arq, optimize=True)
        print(arq.name, arq.stat().st_size // 1024, "KB")


def montar() -> Image.Image:
    global SOL
    P = PERIODO
    cfg = {
        "manha": dict(amb="#aab6cc", k_amb=0.6, sol="#fff0d6", k_sol=0.78, nevoa="#c4d2e4", k_nevoa=0.3,
                      quente="#fff2dc", fria="#1e3a62", raios=0.14, aceso=0.0, fogo=0.55, poca=0.12, dir=(1.0, 0.55),
                      passos=26),
        "tarde": dict(amb="#86627a", k_amb=0.5, sol="#ffa45a", k_sol=0.92, nevoa="#e89a78", k_nevoa=0.32,
                      quente="#ffcf90", fria="#2a1a3a", raios=0.55, aceso=0.5, fogo=0.85, poca=0.5, dir=(1.0, 0.14),
                      passos=70),
        "noite": dict(amb="#34467a", k_amb=0.4, sol="#8aa6ee", k_sol=0.14, nevoa="#1a2648", k_nevoa=0.38,
                      quente="#ffd8a0", fria="#0a1630", raios=0.0, aceso=1.0, fogo=1.0, poca=1.1, dir=None, passos=0),
    }[P]

    ceu1 = ceu()
    c_longe, c_perto = montanhas()
    L = pintar(cfg["aceso"], cfg["fogo"])
    c_vale, e_vale, c_ponte, c_acamp, e_acamp = L["vale"], L["e_vale"], L["ponte"], L["acamp"], L["e_acamp"]
    c_morro, c_estrada, c_tras, c_forte, e_forte = L["morro"], L["estrada"], L["tras"], L["forte"], L["e_forte"]
    c_bal, e_bal, c_ent, c_obras, c_frente = L["bal"], L["e_bal"], L["ent"], L["obras"], L["frente"]
    fum = fumaca()

    # ── Fundo (cores já da hora): céu, cordilheiras com perspectiva aérea.
    nevoa = hexa(cfg["nevoa"])
    img = ampliar(ceu1)
    for cam, r, kn in ((c_longe, 1.6, 0.35), (c_perto, 1.1, 0.18)):
        a = desfocar_rgba(ampliar(cam.c), r)
        a[:, :, :3] = a[:, :, :3] * (1 - kn) + nevoa * kn
        img = sobre(img, a)
    ceu_aberto = 1 - np.clip(desfocar_rgba(ampliar(c_longe.c), 1.6)[:, :, 3], 0, 1)

    # ── Albedo das camadas iluminadas, com a profundidade de campo de cada plano.
    alb = np.zeros_like(img)
    alfa = np.zeros(img.shape[:2], np.float32)
    planos = [(c_vale, 0.9), (c_ponte, 0.3), (c_acamp, 0.8), (c_morro, 0.25), (c_estrada, 0.2), (c_tras, 0.5),
              (c_forte, 0.0), (c_bal, 0.0), (c_ent, 0.0), (c_obras, 0.0)]
    longe_k = np.zeros(img.shape[:2], np.float32)
    for cam, r in planos:
        a = desfocar_rgba(ampliar(cam.c), r)
        alb = sobre(alb, a)
        alfa = np.maximum(alfa, a[:, :, 3])
        if cam is c_vale or cam is c_acamp:
            longe_k = np.maximum(longe_k, a[:, :, 3])
        elif cam is c_ponte:                      # a ponte fica com menos névoa que o vale (retoque de leitura)
            longe_k = longe_k * (1 - a[:, :, 3]) + a[:, :, 3] * 0.4
        else:
            longe_k = longe_k * (1 - a[:, :, 3])
    # Oclusão no pé das muralhas e sombra projetada no chão.
    estrutura = np.clip(c_tras.c[:, :, 3] + c_forte.c[:, :, 3] + c_bal.c[:, :, 3] + c_obras.c[:, :, 3], 0, 1)
    chao = ((c_morro.c[:, :, 3] > 0.5) | (c_estrada.c[:, :, 3] > 0.5)) & (estrutura < 0.5)
    if cfg["dir"]:
        som = sombra_projetada((estrutura > 0.5).astype(np.float32), chao.astype(np.float32), cfg["dir"][0],
                               -cfg["dir"][1], cfg["passos"])
        SOL = SOL * (1 - 0.88 * som)
    ao = Camada()
    ao.m(rect(300, CHAO_Y, 640, CHAO_Y + 4) & ~(estrutura > 0.5), "#000000", 0.55)
    ao.m(elip(BICO, 263, 30, 3), "#000000", 0.5)
    ao.m(elip(TORRE[0], TORRE[3] + 1, 36, 3), "#000000", 0.5)
    ao.m(elip(521, PONTE[1] + 2, 26, 2), "#000000", 0.5)

    # ── Luz: ambiente + sol (pelas faces que o encaram) + poças das chamas.
    sol3 = desfocar(ampliar(SOL[:, :, None]), 0.7)[:, :, 0]
    amb = hexa(cfg["amb"]) * cfg["k_amb"]
    luz = np.zeros_like(img) + amb
    luz += sol3[:, :, None] * hexa(cfg["sol"]) * cfg["k_sol"]
    luzes = [((358, 184), 70, 1.0, "#ff9a48"), ((624, 182), 64, 1.0, "#ff9a48"), ((494, 276), 95, 1.4, "#ff8a38"),
             ((550, 274), 95, 1.4, "#ff8a38"), ((521, 214), 60, 0.9 * cfg["aceso"], "#ffa050"),
             ((461, 120), 80, 0.45 * cfg["aceso"], "#ffb060"), ((590, 150), 70, 0.4 * cfg["aceso"], "#ffb060")]
    if CERCO:
        luzes += [((84, 242), 40, 0.8, "#ff8a30"), ((208, 244), 40, 0.8, "#ff8a30"),
                  ((TORRE[0], TORRE[2] + 14), 90, 0.9, "#ff6a28")]
    calor = np.zeros(img.shape[:2], np.float32)
    for i, ((x, y), raio, k, cor) in enumerate(luzes):
        poca = luz_de_chama(x, y, raio, 0.85, 31 + i) * k * cfg["poca"]
        luz += (poca * 1.3)[:, :, None] * hexa(cor)
        calor = np.maximum(calor, poca)
    lit = alb * luz
    lit = lit * (1 - desfocar_rgba(ampliar(ao.c), 5)[:, :, 3:4])
    # Perspectiva aérea no vale (longe e na névoa).
    lk = (longe_k * cfg["k_nevoa"] * 1.6 * (1 - 0.65 * np.clip((YA - 214) / 120, 0, 1)))[:, :, None]
    lit = lit * (1 - lk) + nevoa * hexa(cfg["amb"]) * 1.3 * lk
    img = img * (1 - alfa[:, :, None]) + lit * alfa[:, :, None]
    ceu_aberto = ceu_aberto * (1 - alfa)

    # ── Contraluz: o sol (ou a lua) nas bordas voltadas para ele; o fogo nas bordas perto dos braseiros.
    sx, sy = SOL_POS[P]
    rim = np.zeros((H, W), np.float32)
    for cam in (c_forte, c_bal, c_tras, c_obras):
        rim = np.maximum(rim, borda_para(cam.c[:, :, 3], sx, sy))
    rim3 = desfocar(ampliar(rim[:, :, None]), 0.6)[:, :, 0]
    k_rim = {"manha": 0.25, "tarde": 0.55, "noite": 0.1}[P]
    img += (rim3 * k_rim)[:, :, None] * hexa(cfg["sol"] if P != "noite" else "#9ab4ff")

    # ── Reflexo no fosso: a fortaleza espelhada, ondulada e escurecida.
    fosso1 = poly([(468, 237), (640, 232), (640, 269), (468, 273)])
    fosso3 = desfocar(ampliar(fosso1.astype(np.float32)[:, :, None]), 0.8)[:, :, 0]
    eixo = 233.5 * ESC
    ys = np.clip((2 * eixo - YS).astype(np.int32), 0, H * ESC - 1)
    xs = np.clip((XS + 2.2 * np.sin(YS / 3.1) * ESC * 0.6).astype(np.int32), 0, W * ESC - 1)
    refl = img[ys, xs]
    agua = img * 0.35 + refl * 0.5 * hexa("#9ab4c8")
    listra = (np.sin(YS / 2.0 + XS / 40.0) > 0.86)[:, :, None]
    agua = np.where(listra, agua * 1.35, agua)
    img = img * (1 - fosso3[:, :, None]) + agua * fosso3[:, :, None]

    # ── Emissivos: janelas, tochas, braseiros, o vão do portão, fogueiras; com halo.
    for ecam, r, ganho, kh in ((e_forte, 0.3, 1.2, 0.9), (e_bal, 0.3, 1.2, 0.9), (e_acamp, 0.6, 1.0, 0.7),
                               (e_vale, 0.6, 1.0, 0.6)):
        em = desfocar_rgba(ampliar(ecam.c), r)
        img = img * (1 - em[:, :, 3:4]) + em[:, :, :3] * em[:, :, 3:4] * ganho
        halo = em[:, :, :3] * em[:, :, 3:4]
        img += (desfocar(halo, 5) * 0.8 + desfocar(halo, 22) * 0.7) * ganho * kh
    # Reflexo das chamas e janelas na água.
    em_all = desfocar_rgba(ampliar(e_forte.c), 0.3)
    em_rgb = em_all[:, :, :3] * em_all[:, :, 3:4]
    ref_em = em_rgb[ys, xs]
    img += desfocar(ref_em, 2.5) * fosso3[:, :, None] * 0.8

    # ── Fumaça do cerco.
    if CERCO:
        f3 = desfocar(ampliar(fum[:, :, None]), 2.5)[:, :, 0]
        cor_f = {"manha": hexa("#6a6c72"), "tarde": hexa("#5a3e42"), "noite": hexa("#1a1c28")}[P]
        base_f = np.clip((YA - 60) / 60, 0, 1)[:, :, None]
        cor_f = cor_f * (0.8 + 0.4 * (1 - base_f)) + hexa("#ff7a30") * 0.35 * base_f * (1.0 if P == "noite" else 0.4)
        img = img * (1 - f3[:, :, None] * 0.85) + cor_f * f3[:, :, None] * 0.85

    # ── Raios de sol pelas nuvens e névoa no vale.
    if cfg["raios"] > 0:
        cl = np.clip(ampliar(ceu1).mean(2) * ceu_aberto - 0.55, 0, None)
        raios = raios_de_sol(cl.astype(np.float32), sx, sy)
        img += raios[:, :, None] * hexa(cfg["sol"]) * cfg["raios"] * 2.2
    neb = (fbm(2101, 30, 3) * np.exp(-((Y - 238) / 14) ** 2) * np.clip((360 - X) / 120, 0, 1))
    neb3 = desfocar(ampliar(neb[:, :, None]), 6)[:, :, 0]
    a_ponte = desfocar(ampliar(c_ponte.c[:, :, 3:4]), 2)[:, :, 0]
    neb3 = neb3 * (1 - 0.6 * a_ponte)                 # a névoa passa por trás da ponte (retoque de leitura)
    img = img * (1 - neb3[:, :, None] * 0.32) + nevoa * neb3[:, :, None] * 0.32 * (1.2 if P != "noite" else 0.9)
    horiz = np.exp(-((YA - 214) / 16) ** 2) * (0.08 if P == "manha" else 0.18) * (1 - 0.6 * a_ponte)
    img = img * (1 - horiz[:, :, None]) + nevoa * horiz[:, :, None]

    # ── Faíscas dos braseiros (e do fogo da torre no cerco).
    g = np.random.default_rng(97)
    fa = np.zeros(img.shape[:2], np.float32)
    fontes = [(494, 274), (550, 272)] + ([(TORRE[0], TORRE[2] + 6)] if CERCO else [])
    for (x0, y0) in fontes:
        for _ in range(26):
            x = int((x0 + (g.random() - 0.5) * 10) * ESC)
            y = int((y0 - g.random() ** 0.7 * 40) * ESC)
            if 0 <= x < W * ESC - 2 and 0 <= y < H * ESC - 2:
                fa[y:y + 2, x:x + 2] += 0.5 + g.random() * 0.5
    img += desfocar(np.clip(fa, 0, 1)[:, :, None], 0.6) * hexa("#ffb050") * cfg["fogo"] * 0.9

    # ── Primeiro plano desfocado e escurecido.
    fr = desfocar_rgba(ampliar(c_frente.c), 8)
    escuro = {"manha": 0.32, "tarde": 0.22, "noite": 0.12}[P]
    img = sobre(img, fr * np.array([escuro, escuro, escuro * 1.05, 1], np.float32))

    # ── Bloom, curva de tom, cor, calma à esquerda, vinheta e grão.
    lum = img.mean(2, keepdims=True)
    claro = np.clip(img * (lum > 0.75), 0, 3)
    img += desfocar_f(claro, 10) * 0.3 + desfocar_f(claro, 36) * 0.28
    joelho = 0.74
    img = np.where(img < joelho, img, joelho + (1 - joelho) * (1 - np.exp(-(img - joelho) / (1 - joelho))))
    quente, fria = hexa(cfg["quente"]), hexa(cfg["fria"])
    lum = np.clip(img.mean(2, keepdims=True), 0, 1)
    img = img * (0.8 + 0.2 * (lum * quente + (1 - lum) * (fria * 0.5 + 0.5)))
    img = np.clip((img - 0.5) * 1.06 + 0.5, 0, 1.3)
    xn = XS / (W * ESC)
    calma = np.clip((0.46 - xn) / 0.16, 0, 1)[:, :, None]
    media = desfocar_f(np.clip(img, 0, 1.3), 18)
    img = media + (img - media) * (1 - 0.4 * calma)
    img *= 1 - 0.1 * calma
    v = (xn - 0.62) ** 2 * 1.0 + (YS / (H * ESC) - 0.46) ** 2 * 1.2
    img *= (1 - np.clip(v - 0.08, 0, 1) * 0.75)[:, :, None]
    img += (g.random(img.shape[:2]).astype(np.float32)[:, :, None] - 0.5) * 0.02
    return Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8))


def main() -> None:
    global PERIODO, CERCO
    PASTA.mkdir(parents=True, exist_ok=True)
    args = sys.argv[1:]
    horas = [a for a in args if a in PERIODOS] or list(PERIODOS)
    versoes = [v for v in args if v in ("cerco", "inteira")] or ["inteira", "cerco"]
    so_mascaras = args and all(a == "mascaras" or a in ("cerco", "inteira") for a in args)
    for versao in versoes:
        CERCO = versao == "cerco"
        if "mascaras" in args or not args:
            mascaras()
        if so_mascaras:
            continue
        for p in horas:
            PERIODO = p
            img = montar()
            nome = f"fortaleza{'-cerco' if CERCO else ''}-{p}"
            img.save(PASTA / f"{nome}.webp", quality=85, method=6)
            img.resize((960, 540), Image.LANCZOS).save(PASTA / f"{nome}-960.webp", quality=84, method=6)
            print(nome, (PASTA / f"{nome}.webp").stat().st_size // 1024, "KB,",
                  (PASTA / f"{nome}-960.webp").stat().st_size // 1024, "KB (960)")


if __name__ == "__main__":
    main()
