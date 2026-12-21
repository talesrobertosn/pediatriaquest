#!/usr/bin/env python3
"""Cenário HD-2D dos vídeos do Orto Questões: O ANEL DE PEDRA (10/12/2026).

Metáfora genérica de "anel que segura com uma ruptura e cede com duas" (o anel de Goss do ombro no vídeo 40, o anel
pélvico e qualquer outro anel). É arquitetura, não anatomia: um anel monumental de aduelas de arenito, de pé num
terraço de lajes sobre um vale, apoiado em DOIS PILARES: o superior, uma escora de cantaria que sobe em diagonal até o
penhasco da direita, e o inferior, a coluna com capitel em sela, fuste de tambores, toro, plinto e degrau. Duas juntas
do anel não têm argamassa: ficam abertas e são atadas por pares de correntes de ferro grossas, chumbadas em placas
com olhal (os ligamentos). Da aduela-chave, com o relevo de círculo e losango, pende uma lanterna de ferro. Dois
braseiros de tripé ladeiam a coluna. Atrás, a balaustrada, o vale com o rio, as cordilheiras e o céu; à esquerda
(calma e escura, o vídeo escreve ali) os ciprestes e o terraço na sombra; à direita, o penhasco com hera.

Arte original feita por código (numpy + PIL), na técnica de scripts/cenarios/video_pediatria.py: as ferramentas
(classe Camada, pincéis, desfoque, luz) vêm de scripts/cenarios/video_reabilitacao.py, e o céu, as cordilheiras, a
cantaria bloco a bloco, a contraluz e os raios de sol vêm de scripts/cenarios/video_fortaleza.py. Pintada em pixel art
640 x 360, camada por camada (sementes fixas, rampas de 7 a 9 tons com pontilhado ordenado): cada aduela tem tom
próprio, chanfro de luz e de sombra, arquivolta com bocel e filete, veio, escorrido de chuva, rachaduras e musgo, e a
espessura do anel aparece em perspectiva (o intradorso e as faces das juntas abertas). Montada em 3x (1920 x 1080)
com a luz calculada por pixel: faces voltadas para o sol (normal a normal), sombra projetada no terraço, contraluz nas
bordas, poças de luz dos braseiros e da lanterna com queda em degraus, raios de sol, névoa no vale, poeira no ar,
bloom, mapeamento de tom, correção de cor, vinheta e grão.

Três variantes (o mesmo cenário, sementes fixas; só muda o dano), cada uma nas três horas:
- anel-0: o anel inteiro, firme.
- anel-1: UMA ruptura. A aduela da esquerda (a das 9 horas) caiu e está rachada em duas no terraço, sobre as lajes
  partidas; o anel continua de pé (segura).
- anel-2: DUAS rupturas. A mesma aduela caída e, na junta de correntes de cima à esquerda, a corrente de fora partida
  (um toco pendurado de cada lado, o último elo aberto); o trecho de duas aduelas entre as rupturas cedeu e pende torto
  da corrente de dentro, esticada, girado para dentro do vão; entulho e lascas no chão e poeira no ar.

Centro das rupturas em pixels da tela de 1920 x 1080:
- Ruptura 1 (o vão da aduela que caiu, anel-1 e anel-2): (1116, 444). A aduela caída no chão: (1002, 954).
- Ruptura 2 (a junta com a corrente partida, só anel-2): (1223, 244). O trecho que cedeu, no anel-2, tem o centro
  em (1243, 387) (no anel inteiro ele fica em (1156, 311)).
- Outros pontos: centro do anel (1356, 444), raio externo 282 e interno 198; a coluna (pilar inferior) de y 705 a
  978, eixo x 1356; a escora (pilar superior) do anel em (1554, 246) até o penhasco em (1866, 54); a outra junta de
  correntes, intacta nas três, em (1556, 577).

Horas: manha (sol alto à direita e à frente: as faces do anel claras, sombras curtas para trás), tarde (o sol baixo
dentro do vão do anel: contraluz, bordas em fogo, sombras compridas para a frente, raios de sol; braseiros e lanterna
acesos fracos), noite (lua fria, lanterna e braseiros como luzes principais).
Saída: public/pixel/videos/anel-{0,1,2}-{manha,tarde,noite}.webp (1920 x 1080) e anel-{v}-{hora}-960.webp.
Uso: python3 scripts/cenarios/video_anel.py [0] [1] [2] [manha] [tarde] [noite]
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from video_reabilitacao import (  # noqa: E402  (pincéis, materiais e montagem do salão de reabilitação)
    ESC, FERRO, FOLHA, H, MADEIRA, W, X, XA, XS, Y, YA, YS, Camada, ampliar, desfocar, desfocar_f,
    desfocar_rgba, elip, fbm, hash2, hexa, luz_de_chama, poly, rampa, rect, ruido, sobre, traco,
)
import video_fortaleza as vf  # noqa: E402  (céu, cordilheiras, cantaria, contraluz e raios de sol)
from video_fortaleza import FERRO_C, GRAMA, MURO, ROCHA, alvenaria, borda_para, raios_de_sol  # noqa: E402

PASTA = Path(__file__).resolve().parents[2] / "public" / "pixel" / "videos"
PERIODOS = ("manha", "tarde", "noite")
VARIANTES = (0, 1, 2)
PERIODO = "tarde"
VARIANTE = 0

# ─────────────────────────────── Materiais próprios ───────────────────────────────
ARENITO = rampa(["#140f0e", "#221915", "#33261e", "#463428", "#5a4433", "#715640", "#8a6a4f", "#a6825f", "#c29d76"])
LAJE = rampa(["#161314", "#221e1e", "#302928", "#3f3633", "#504540", "#62554e", "#776760", "#8e7b70", "#a69284"])
FERRUGEM = rampa(["#1e0c06", "#36160a", "#53220e", "#743214", "#94461e"])
CIPRESTE = rampa(["#05090a", "#0a110f", "#0f1a15", "#15241c", "#1c3024", "#263e2e"])

# ─────────────────────────────── Geometria (pixels da arte 640 x 360) ───────────────────────────────
CX, CY = 452.0, 148.0          # centro do anel
R_OUT, R_IN = 94.0, 66.0       # raios externo e interno
R_MEIO = (R_OUT + R_IN) / 2
CHAVE = 6.0                    # quanto a aduela-chave salta para fora
N = 16                         # aduelas
DTH = 2 * math.pi / N
TH0 = -math.pi / 2             # a aduela-chave (k = 0) no alto; k cresce no sentido horário da tela
K_FALTA = 12                   # a aduela das 9 horas (ruptura 1)
K_CEDE = (13, 14)              # o trecho que cede no anel-2
J_A = 14.5                     # junta de correntes de cima à esquerda (ruptura 2 no anel-2)
J_B = 5.5                      # junta de correntes de baixo à direita (sempre intacta)
FOLGA = 2.6                    # meia largura da junta aberta
EXT = (-7.0, 3.0)              # espessura do anel em perspectiva (para o ponto de fuga)
PASSOS = 8
FUGA = (320.0, 205.0)          # horizonte
CHAO_Y = 262                   # começo do terraço (pé da balaustrada)
BASE_Y = 326                   # pé da coluna
LANTERNA = (452, 110)
BRASAS = ((382, 314), (522, 314))
QUEDA = (334.0, 318.0)         # centro da aduela caída
ESCORA = ((505.0, 95.0), (624.0, 16.0))
SOL_POS = {"manha": (560, 34), "tarde": (470, 120), "noite": (318, 42)}
# Direção da luz (x para a direita, y para baixo, z para a câmera).
SOL3 = {"manha": (0.5, -0.62, 0.6), "tarde": (0.08, -0.3, -0.95), "noite": (-0.45, -0.7, 0.55)}

SOL = np.zeros((H, W), np.float32)
ESTRUT = np.zeros((H, W), np.float32)   # o que joga sombra no terraço


def marcar_sol(mask, k) -> None:
    global SOL
    SOL = np.where(np.asarray(mask, bool), np.broadcast_to(np.asarray(k, np.float32), (H, W)), SOL)


def junta_ang(j: float) -> float:
    return TH0 + j * DTH


def polar_pt(th: float, rho: float) -> tuple[float, float]:
    return CX + rho * math.cos(th), CY + rho * math.sin(th)


def transf_cede() -> tuple[float, tuple[float, float], tuple[float, float]]:
    """Giro do trecho que cede (anel-2): em torno do olhal fixo da corrente de dentro, para dentro do vão."""
    piv = polar_pt(junta_ang(J_A) + math.radians(9.5), 73.5)
    return math.radians(-48), piv, (0.0, 6.0)


def aplicar(pt, alpha, piv, desl):
    dx, dy = pt[0] - piv[0], pt[1] - piv[1]
    ca, sa = math.cos(alpha), math.sin(alpha)
    return piv[0] + dx * ca - dy * sa + desl[0], piv[1] + dx * sa + dy * ca + desl[1]


def local(alpha, piv, desl, ox=0.0, oy=0.0):
    """Coordenadas no anel parado do pixel da tela (desfaz o giro da peça e o deslocamento da espessura)."""
    xs = X + 0.5 - ox - desl[0]
    ys = Y + 0.5 - oy - desl[1]
    if alpha == 0:
        return xs, ys
    dx, dy = xs - piv[0], ys - piv[1]
    ca, sa = math.cos(-alpha), math.sin(-alpha)
    return piv[0] + dx * ca - dy * sa, piv[1] + dx * sa + dy * ca


def amostra(t: np.ndarray, xl, yl) -> np.ndarray:
    return t[np.clip(yl.astype(np.int32), 0, H - 1), np.clip(xl.astype(np.int32), 0, W - 1)]


def girar(vx, vy, a):
    return vx * math.cos(a) - vy * math.sin(a), vx * math.sin(a) + vy * math.cos(a)


# Texturas fixas (amostradas nas coordenadas locais, então acompanham a peça que gira).
T_GRAO = fbm(3101, 5)
T_VEIO = fbm(3102, 14)
T_RACHA = fbm(3103, 7, 4)
T_RACHA2 = fbm(3104, 5, 4)
T_ESCORRE = ruido(3105, 1.3, 12)
T_MUSGO = fbm(3106, 4)
T_FINO = ruido(3107, 1.0)


# ─────────────────────────────── O anel ───────────────────────────────
def pintar_peca(c: Camada, ks, alpha=0.0, piv=(0.0, 0.0), desl=(0.0, 0.0), racha_extra=()) -> np.ndarray:
    """Pinta as aduelas `ks` do anel (com a espessura em perspectiva) já giradas e deslocadas. Devolve a máscara."""
    ks = np.array(sorted(ks))
    sx, sy, sz = SOL3[PERIODO]
    Lx, Ly = girar(-0.6, -0.8, -alpha)          # luz de modelagem, no referencial da peça
    total = np.zeros((H, W), bool)

    def geo(ox, oy):
        xl, yl = local(alpha, piv, desl, ox, oy)
        dx, dy = xl - CX, yl - CY
        rho = np.hypot(dx, dy)
        th = np.arctan2(dy, dx)
        kf = ((th - TH0) % (2 * math.pi)) / DTH
        k = np.floor(kf + 0.5).astype(np.int64) % N
        dth = (kf - np.round(kf)) * DTH
        dj = (DTH / 2 - np.abs(dth)) * rho
        viz = (k + np.where(dth > 0, 1, -1)) % N
        jn = (k + np.where(dth > 0, 0.5, -0.5)) % N
        aberta = ~np.isin(viz, ks) | np.isclose(jn, J_A) | np.isclose(jn, J_B)
        rout = R_OUT + np.where(k == 0, CHAVE, 0.0)
        m = (rho >= R_IN) & (rho < rout) & np.isin(k, ks)
        m &= ~(np.isclose(jn, J_A) & (dj < FOLGA)) & ~(np.isclose(jn, J_B) & (dj < FOLGA))
        return xl, yl, rho, th, k, dth, dj, aberta, rout, m

    # Espessura: cópias deslocadas para o ponto de fuga, da mais funda para a mais rasa.
    for d in range(PASSOS, 0, -1):
        f = d / PASSOS
        xl, yl, rho, th, k, dth, dj, aberta, rout, m = geo(EXT[0] * f, EXT[1] * f)
        ct, st = np.cos(th), np.sin(th)
        d_out, d_in = rout - rho, rho - R_IN
        d_j = np.where(aberta, dj, 99)
        sinal = np.where(dth > 0, 1.0, -1.0)
        nx = np.where(d_out < d_in, ct, -ct)
        ny = np.where(d_out < d_in, st, -st)
        usa_j = d_j < np.minimum(d_out, d_in)
        nx = np.where(usa_j, -st * sinal, nx)
        ny = np.where(usa_j, ct * sinal, ny)
        tom = (hash2(k, 1, 3111) - 0.5) * 0.14
        v = 0.4 + 0.24 * (nx * Lx + ny * Ly) - 0.14 * f + tom + (amostra(T_GRAO, xl, yl) - 0.5) * 0.14
        v = np.where((dj < 0.6) & ~aberta & ~usa_j, v - 0.25, v)
        v = np.where(d == PASSOS, v - 0.12, v)                       # a aresta de trás
        musgo = (ny * math.cos(alpha) + nx * math.sin(alpha) < -0.4) & (amostra(T_MUSGO, xl, yl) > 0.56)
        c.r(m, np.clip(v, 0, 0.999), ARENITO)
        c.r(m & musgo, np.clip(0.25 + 0.3 * amostra(T_MUSGO, xl, yl), 0, 0.999), GRAMA, a=0.8)
        nsx, nsy = girar(nx, ny, alpha)
        marcar_sol(m, np.clip(nsx * sx + nsy * sy, 0, 1) * 0.95)
        total |= m

    # A face da frente.
    xl, yl, rho, th, k, dth, dj, aberta, rout, m = geo(0, 0)
    ct, st = np.cos(th), np.sin(th)
    tom = (hash2(k, 2, 3112) - 0.5) * 0.2
    v = 0.6 + tom + (amostra(T_GRAO, xl, yl) - 0.5) * 0.16 + (amostra(T_VEIO, xl, yl) - 0.5) * 0.1
    v = v + (amostra(T_FINO, xl, yl) - 0.5) * 0.06
    d_out, d_in = rout - rho, rho - R_IN
    sinal = np.where(dth > 0, 1.0, -1.0)
    # Arquivolta de fora: bocel arredondado, filete escuro e o chanfro de cada aresta.
    v = np.where(d_out < 3.5, v + 0.2 * (ct * Lx + st * Ly) * (1 - d_out / 3.5) + 0.04, v)
    v = np.where((d_out >= 3.5) & (d_out < 4.6), v - 0.2, v)
    v = np.where((d_out >= 4.6) & (d_out < 5.6), v + 0.07, v)
    v = np.where(d_in < 2.6, v + 0.17 * (-ct * Lx - st * Ly), v)
    v = np.where((d_in >= 2.6) & (d_in < 3.6), v - 0.18, v)
    v = np.where(dj < 1.6, v + 0.16 * (-st * sinal * Lx + ct * sinal * Ly), v)
    v = np.where((dj < 0.6) & ~aberta, v - 0.36, v)                      # argamassa
    # Aduela-chave: relevo de círculo com um losango no meio.
    kx, ky = polar_pt(TH0, (R_IN + R_OUT + CHAVE) / 2)
    dk = np.hypot(xl - kx, yl - ky)
    chave = k == 0
    v = np.where(chave & (dk < 7.2) & (dk >= 6.0), v - 0.24, v)
    v = np.where(chave & (dk < 6.0) & (dk >= 5.0), v + 0.14 * (-(xl - kx) * 0.6 - (yl - ky) * 0.8) / 5, v)
    los = np.abs(xl - kx) + np.abs(yl - ky)
    v = np.where(chave & (los < 3.4), v + 0.12 - 0.06 * ((xl - kx) + (yl - ky)) / 3.4, v)
    v = np.where(chave & (los >= 3.4) & (los < 4.2), v - 0.2, v)
    # Desgaste: escorridos de chuva, lascas nas quinas, rachaduras finas.
    v = v - np.clip(amostra(T_ESCORRE, xl, yl) - 0.6, 0, 1) * 0.5
    lasca = (hash2(k, 5, 3113) > 0.55) & (dj < 3.5) & (d_out < 4) & (amostra(T_GRAO, xl, yl) > 0.5)
    v = np.where(lasca, v - 0.15, v)
    racha = (np.abs(amostra(T_RACHA, xl, yl) - 0.5) < 0.011) & (hash2(k, 6, 3114) > 0.5)
    for kr in racha_extra:                                              # rachaduras do dano
        racha |= (k == kr) & (np.abs(amostra(T_RACHA2, xl, yl) - 0.5) < 0.016)
    v = np.where(racha, v - 0.3, v)
    c.r(m, np.clip(v, 0, 0.999), ARENITO)
    c.m(m & racha & (np.roll(racha, 1, 0) == 0), ARENITO[6], 0.25)
    # Musgo no alto do anel e na barriga do vão.
    mg = m & (((st < -0.3) & (d_out < 2.5 + 3 * amostra(T_MUSGO, xl, yl))) | ((st > 0.45) & (d_in < 2.0))) \
        & (amostra(T_MUSGO, xl, yl) > 0.52)
    c.r(mg, np.clip(0.2 + 0.45 * amostra(T_MUSGO, xl, yl), 0, 0.999), GRAMA, a=0.85)
    marcar_sol(m, np.clip(0.12 + 0.9 * sz, 0.05, 1) + 0.25 * np.clip(girar(ct, st, alpha)[0] * sx + girar(ct, st, alpha)[1] * sy, 0, 1) * (d_out < 3.5))
    total |= m
    return total


def elo(c: Camada, x, y, ang, de_frente: bool, a=3.4, b=2.7, aberto=False) -> None:
    """Um elo de ferro batido: de frente (anel com o furo) ou de lado (barra), com contorno, brilho e ferrugem."""
    ca, sa = math.cos(ang), math.sin(ang)
    u = (X + 0.5 - x) * ca + (Y + 0.5 - y) * sa
    w = -(X + 0.5 - x) * sa + (Y + 0.5 - y) * ca
    if not de_frente:
        b = b * 0.42
    fora = (u / (a + 0.7)) ** 2 + (w / (b + 0.7)) ** 2 <= 1
    corpo = (u / a) ** 2 + (w / b) ** 2 <= 1
    furo = ((u / (a * 0.46)) ** 2 + (w / (b * 0.38)) ** 2 <= 1) if de_frente else np.zeros_like(corpo)
    if aberto:
        corpo &= ~((u > 0) & (np.abs(w) < b * 0.5))
        fora &= ~((u > 0.4) & (np.abs(w) < b * 0.3))
    c.m(fora & ~furo, "#050506", 0.9)
    vv = 0.55 - 0.32 * w / max(b, 0.5) * (1 if ca >= 0 else -1) - 0.1 * u / a
    rad = np.sqrt((u / a) ** 2 + (w / b) ** 2)
    vv = np.where(de_frente, vv + 0.18 * np.cos((rad - 0.73) * 7), vv)
    c.r(corpo & ~furo, np.clip(vv, 0, 0.999), FERRO_C, pont=0.7)
    ferr = corpo & ~furo & (hash2(np.floor(X / 2), np.floor(Y / 2), int(x * 7 + y)) > 0.72)
    c.r(ferr, 0.5 + 0.0 * X, FERRUGEM, a=0.7)
    marcar_sol(corpo & ~furo, 0.55 + 0.3 * np.clip(-w / max(b, 0.5), 0, 1))


def corrente(c: Camada, p0, p1, flecha=1.0, passo=4.6, ate: float = 1.0) -> list:
    """Corrente grossa de p0 a p1 com uma barriga leve; `ate` < 1 deixa só o começo. Devolve os centros dos elos."""
    L = math.hypot(p1[0] - p0[0], p1[1] - p0[1])
    ux, uy = (p1[0] - p0[0]) / L, (p1[1] - p0[1]) / L      # nasce na borda do olhal, não no meio da placa
    p0 = (p0[0] + ux * 3.2, p0[1] + uy * 3.2)
    p1 = (p1[0] - ux * 3.2, p1[1] - uy * 3.2)
    L = L - 6.4
    n = max(2, int(round(L / passo)))
    centros = []
    for i in range(n + 1):
        t = i / n
        if t > ate + 1e-6:
            break
        x = p0[0] + (p1[0] - p0[0]) * t
        y = p0[1] + (p1[1] - p0[1]) * t + flecha * math.sin(math.pi * t)
        centros.append((x, y))
    for i, (x, y) in enumerate(centros):
        if i + 1 < len(centros):
            ang = math.atan2(centros[i + 1][1] - y, centros[i + 1][0] - x)
        else:
            ang = math.atan2(y - centros[i - 1][1], x - centros[i - 1][0])
        elo(c, x, y, ang, i % 2 == 0)
    return centros


def pendente(c: Camada, p0, n: int, lado: float, quebrado=True) -> None:
    """O toco de corrente que ficou pendurado num olhal, balançando, com o último elo aberto."""
    x, y = p0
    for j in range(n):
        y2 = y + 4.4
        x2 = x + lado * 0.45 * math.sin(j * 0.7 + 0.4)
        ang = math.atan2(y2 - y, x2 - x)
        elo(c, (x + x2) / 2, (y + y2) / 2, ang, j % 2 == 0, aberto=quebrado and j == n - 1)
        x, y = x2, y2


def chumbador(c: Camada, x, y) -> None:
    """Placa de ferro chumbada na pedra com quatro cravos e o olhal grosso."""
    pl = rect(x - 4, y - 4, x + 5, y + 5)
    c.m(rect(x - 5, y - 5, x + 6, y + 6), "#0a0706", 0.6)
    c.r(pl, np.clip(0.38 + 0.25 * ((x - X) + (y - Y)) / 8, 0, 0.999), FERRO_C)
    c.m(pl & ((X == x - 4) | (Y == y - 4)), FERRO_C[4], 0.8)
    c.m(pl & ((X == x + 4) | (Y == y + 4)), FERRO_C[1], 0.8)
    for dx, dy in ((-3, -3), (3, -3), (-3, 3), (3, 3)):
        c.p(x + dx, y + dy, FERRO_C[5])
        c.p(x + dx + 1, y + dy + 1, FERRO_C[0])
    c.r(elip(x + 0.5, y + 0.5, 2.6, 2.6) & ~elip(x + 0.5, y + 0.5, 1.1, 1.1),
        np.clip(0.6 - 0.3 * ((X - x) + (Y - y)) / 3, 0, 0.999), FERRO_C)
    c.m(rect(x - 3, y + 5, x + 4, y + 10) & (T_ESCORRE > 0.45), FERRUGEM[2], 0.55)   # escorrido de ferrugem
    marcar_sol(pl, 0.6)


def juntas_de_corrente(c: Camada, j: float, partida=False, alpha=0.0, piv=(0, 0), desl=(0, 0)) -> None:
    """Par de correntes atando uma junta aberta (os ligamentos). O lado de ângulo menor pode estar girado (peça que
    cedeu); `partida` rompe a corrente de fora."""
    th = junta_ang(j)
    for rho, fora in ((73.5, False), (86.5, True)):
        a = polar_pt(th - math.radians(9.5), rho)        # olhal na aduela de ângulo menor
        b = polar_pt(th + math.radians(9.5), rho)          # olhal na aduela de ângulo maior
        a = aplicar(a, alpha, piv, desl)
        a = (round(a[0]), round(a[1]))
        b = (round(b[0]), round(b[1]))
        chumbador(c, *a)
        chumbador(c, *b)
        if partida and fora:
            pendente(c, (b[0] + 0.5, b[1] + 3.2), 6, 1.0)
            pendente(c, (a[0] + 0.5, a[1] + 3.2), 3, -1.0)
        else:
            corrente(c, (a[0] + 0.5, a[1] + 0.5), (b[0] + 0.5, b[1] + 0.5), flecha=0.4 if partida else 1.2)


def anel() -> tuple[Camada, Camada]:
    """O anel (com a escora, a coluna, as correntes e a lanterna) e o emissivo da lanterna."""
    global ESTRUT
    c, e = Camada(), Camada()
    escora(c)
    todos = set(range(N))
    if VARIANTE == 0:
        m = pintar_peca(c, todos)
    elif VARIANTE == 1:
        m = pintar_peca(c, todos - {K_FALTA}, racha_extra=(11, 13))
    else:
        m = pintar_peca(c, todos - {K_FALTA} - set(K_CEDE), racha_extra=(11, 15, 0))
        alpha, piv, desl = transf_cede()
        m |= pintar_peca(c, set(K_CEDE), alpha, piv, desl, racha_extra=(13, 14))
    juntas_de_corrente(c, J_B)
    if VARIANTE == 2:
        al, pv, ds = transf_cede()
        juntas_de_corrente(c, J_A, partida=True, alpha=al, piv=pv, desl=ds)
    else:
        juntas_de_corrente(c, J_A)
    coluna(c)
    lanterna(c, e)
    ESTRUT = np.clip(c.c[:, :, 3], 0, 1).copy()
    return c, e


# ─────────────────────────────── Os pilares ───────────────────────────────
def escora(c: Camada) -> None:
    """O pilar superior: a escora de cantaria que sobe do anel até o penhasco, com a capa de pedra no dorso, a
    pingadeira, a face de baixo à mostra e os blocos um a um."""
    (x0, y0), (x1, y1) = ESCORA
    L = math.hypot(x1 - x0, y1 - y0)
    ux, uy = (x1 - x0) / L, (y1 - y0) / L
    nx, ny = -uy, ux                                     # normal para baixo e para a direita
    sx, sy, sz = SOL3[PERIODO]

    def coords(ox=0.0, oy=0.0):
        px, py = X + 0.5 - ox - x0, Y + 0.5 - oy - y0
        return px * ux + py * uy, px * nx + py * ny

    for d in range(PASSOS, 0, -1):
        U, V = coords(EXT[0] * d / PASSOS, EXT[1] * d / PASSOS)
        m = (U > -4) & (U < L + 20) & (V > -11) & (V < 10)
        v = 0.2 + 0.08 * (hash2(np.floor(U / 9), 0, 3201) - 0.5) - 0.08 * d / PASSOS
        v = v + np.where(np.mod(U, 9) < 0.7, -0.12, 0)
        c.r(m, np.clip(v, 0, 0.999), ARENITO)
        marcar_sol(m, max(0.0, nx * sx + ny * sy) * 0.6)
    U, V = coords()
    m = (U > -4) & (U < L + 20) & (V > -11) & (V < 10)
    corpo = m & (V > -7)
    v0 = 0.48 + 0.05 * np.sin(U / 13)
    alvenaria(c, corpo, U, V + 7, 9, 5.6, v0, 3202, ARENITO, escorrido=0.45, pont=0.9)
    capa = m & (V <= -7)
    vc = 0.62 + (hash2(np.floor(U / 7), 1, 3203) - 0.5) * 0.12 + 0.12 * (V < -9.5) - 0.18 * (np.mod(U, 7) < 0.7)
    c.r(capa, np.clip(vc, 0, 0.999), ARENITO)
    c.m(m & (V > -7.2) & (V < -6.2), ARENITO[1], 0.9)                  # pingadeira (sombra da capa)
    c.m(m & (V > 8.8), ARENITO[2], 0.8)
    mg = capa & (fbm(3204, 4) > 0.55)
    c.r(mg, np.clip(0.25 + 0.4 * fbm(3205, 3), 0, 0.999), GRAMA, a=0.85)
    hera = m & (V > 3) & (fbm(3206, 3) > 0.6) & (U > L * 0.55)
    c.r(hera, np.clip(0.2 + 0.5 * ruido(3207, 1.5), 0, 0.999), FOLHA, a=0.95)
    marcar_sol(m, np.clip(0.12 + 0.85 * sz, 0.05, 1))
    marcar_sol(capa, np.clip(0.12 + 0.85 * sz, 0.05, 1) * 0.5 + max(0.0, -sy) * 0.7)


def coluna(c: Camada) -> None:
    """O pilar inferior: capitel em sela que abraça o anel, colarinho, fuste de tambores, toro, plinto e degrau."""
    sx, sy, sz = SOL3[PERIODO]
    xc = CX

    def cilindro(mask, r, v0=0.5, k=0.3):
        nxx = np.clip((X + 0.5 - xc) / r, -1, 1)
        nzz = np.sqrt(np.clip(1 - nxx ** 2, 0, 1))
        v = v0 + k * (-0.55 * nxx + 0.45 * nzz - 0.25) + (fbm(3301, 5) - 0.5) * 0.12
        marcar_sol(mask, np.clip(nxx * sx + nzz * sz, 0, 1) * 0.95 + 0.05)
        return v

    fora_do_anel = np.hypot(X + 0.5 - CX, Y + 0.5 - CY) > R_OUT - 3
    # Capitel: ábaco largo em sela (o anel assenta nele), equino com folhas geométricas e colarinho.
    abaco = rect(xc - 44, 235, xc + 44, 243) & fora_do_anel
    c.r(abaco, np.clip(cilindro(abaco, 52, 0.6) + 0.12 * (Y < 237) - 0.1 * (Y > 241), 0, 0.999), ARENITO)
    c.m(abaco & (Y == 242), ARENITO[1], 0.9)
    c.m(abaco & ((X == xc - 44) | (X == xc + 43)), ARENITO[2], 0.7)
    t = np.clip((Y - 243) / 9, 0, 1)
    equino = (Y >= 243) & (Y < 252) & (np.abs(X + 0.5 - xc) < 41 - 11 * t ** 0.7)
    c.r(equino, np.clip(cilindro(equino, 42, 0.54) - 0.14 * t, 0, 0.999), ARENITO)
    for xx in range(int(xc) - 36, int(xc) + 37, 6):
        folha = equino & (np.abs(X + 0.5 - xx) < 2.6 - 2.2 * t) & (Y > 244)
        c.r(folha, np.clip(cilindro(folha, 42, 0.62) + 0.05, 0, 0.999), ARENITO)
        c.m(equino & (np.abs(X + 0.5 - xx - 3) < 0.6) & (Y > 245), ARENITO[2], 0.7)
    col = rect(xc - 29, 252, xc + 29, 256)
    c.r(col, np.clip(cilindro(col, 29, 0.6), 0, 0.999), ARENITO)
    c.m(col & (Y == 255), ARENITO[1], 0.9)
    c.m(col & (Y == 252), ARENITO[6], 0.5)
    # Fuste de tambores com caneluras, a junta de cada tambor, escorridos e rachaduras.
    R = 26
    fuste = rect(xc - R, 256, xc + R, 300)
    v = cilindro(fuste, R, 0.5)
    nxx = np.clip((X + 0.5 - xc) / R, -1, 1)
    can = np.cos(np.arcsin(nxx) * 9)
    v = v - 0.1 * (can > 0.55) + 0.05 * (can < -0.6)
    tambor = np.floor((Y - 256) / 11)
    v = v + (hash2(tambor, 0, 3302) - 0.5) * 0.12
    v = np.where(np.mod(Y - 256, 11) < 0.8, v - 0.32, v)
    v = np.where((np.mod(Y - 256, 11) >= 0.8) & (np.mod(Y - 256, 11) < 1.8), v + 0.06, v)
    v = v - np.clip(ruido(3303, 1.2, 10) - 0.58, 0, 1) * 0.6
    v = np.where(np.abs(fbm(3304, 6, 4) - 0.5) < 0.01, v - 0.28, v)
    c.r(fuste, np.clip(v, 0, 0.999), ARENITO)
    lasc = fuste & (fbm(3310, 3) > 0.66) & (np.abs(nxx) > 0.75)
    c.r(lasc, np.clip(v - 0.15, 0, 0.999), ARENITO)
    # Toro, escócia, plinto e degrau.
    tt = np.clip((Y - 300) / 8, 0, 1)
    toro = (np.abs(X + 0.5 - xc) < 29 + 3 * np.sin(tt * math.pi)) & (Y >= 300) & (Y < 308)
    c.r(toro, np.clip(cilindro(toro, 32, 0.52) + 0.16 * np.cos((Y - 303.5) / 2.6), 0, 0.999), ARENITO)
    c.m(toro & (Y == 307), ARENITO[1], 0.8)
    plinto = rect(xc - 37, 308, xc + 37, 318)
    alvenaria(c, plinto, X - xc + 37, Y - 308, 18, 10, 0.5 - 0.12 * ((X - xc) / 37), 3305, ARENITO, escorrido=0.4)
    c.m(plinto & (Y == 308), ARENITO[6], 0.8)
    marcar_sol(plinto, np.clip(sz * 0.9, 0.05, 1))
    degrau_topo = rect(xc - 46, 318, xc + 46, 321)
    c.r(degrau_topo, np.clip(0.62 + (fbm(3306, 3) - 0.5) * 0.2, 0, 0.999), ARENITO)
    marcar_sol(degrau_topo, max(0.0, -sy) * 0.9 + 0.1)
    degrau = rect(xc - 46, 321, xc + 46, BASE_Y)
    alvenaria(c, degrau, X - xc + 46, Y - 321, 23, 5, 0.42, 3307, ARENITO, escorrido=0.2, musgo_y=323)
    marcar_sol(degrau, np.clip(sz * 0.85, 0.05, 1))
    # Hera subindo pelo fuste do lado esquerdo e musgo no toro.
    g = np.random.default_rng(3308)
    caule = [(xc - 22, 318), (xc - 21, 296), (xc - 18, 278), (xc - 20, 262)]
    c.m(traco(caule), FOLHA[1], 0.9)
    for _ in range(80):
        yy = 260 + g.random() ** 0.6 * 58
        xx = xc - 24 + g.random() * 8 + math.sin(yy / 9) * 2
        folha = elip(xx, yy, 1.6, 1.1)
        c.r(folha, 0.2 + 0.6 * g.random() + 0.0 * X, FOLHA)
        marcar_sol(folha, 0.4)
    mg = toro & (fbm(3309, 3) > 0.55) & (Y < 304)
    c.r(mg, 0.4 + 0.0 * X, GRAMA, a=0.8)


def lanterna(c: Camada, e: Camada) -> None:
    """A lanterna de ferro pendurada da aduela-chave por uma corrente fina."""
    x, y = LANTERNA
    topo = CY - R_IN
    for j, yy in enumerate(np.arange(topo + 1, y - 5, 2.2)):
        elo(c, x + 0.5, yy, math.pi / 2, j % 2 == 0, a=1.2, b=0.9)
    c.m(poly([(x - 1, y - 6), (x + 2, y - 6), (x + 6, y - 2), (x - 5, y - 2)]), FERRO[3])
    c.m(rect(x - 5, y - 2, x + 6, y - 1), FERRO[5])
    corpo = rect(x - 4, y - 1, x + 5, y + 9)
    c.m(corpo, FERRO[1])
    vidro = rect(x - 3, y, x + 4, y + 8) & ~((X == x) | (X == x + 1) & False)
    e.m(vidro, "#ff9c40", 1.0)
    e.m(rect(x - 2, y + 2, x + 3, y + 8), "#ffc870", 1.0)
    e.m(elip(x + 0.5, y + 5, 1.0, 1.8), "#fff2c8", 1.0)
    c.m(vidro & (X == x), FERRO[2])
    c.m(rect(x - 5, y + 9, x + 6, y + 11), FERRO[4])
    c.m(poly([(x - 2, y + 11), (x + 3, y + 11), (x + 1, y + 13)]), FERRO[3])
    c.p(x - 5, y - 2, FERRO[6])


# ─────────────────────────────── Fundo: vale, balaustrada, terraço, ciprestes, penhasco ───────────────────────────────
def vale() -> Camada:
    """O vale atrás da balaustrada: lavouras em perspectiva, cercas vivas, arvoredos e o rio com o céu refletido."""
    c = Camada()
    chao = Y > 204
    prof = np.clip((Y - 204) / 60, 0, 1)
    fila = np.floor(np.sqrt(np.clip(Y - 204, 0, None)) * 2.4)
    col = np.floor((X + fila * 31) / (30 + fila * 12))
    tipo = hash2(col, fila, 3401)
    v = 0.3 + 0.2 * fbm(3402, 7) + 0.18 * (hash2(col, fila, 3403) - 0.5)
    c.r(chao & (tipo < 0.6), np.clip(v, 0, 0.999), GRAMA)
    trigo = chao & (tipo >= 0.6)
    c.r(trigo, np.clip(v + 0.1 * (np.sin((X - Y) * 1.3) > 0.4), 0, 0.999),
        rampa(["#2a2410", "#3e3418", "#5a4a22", "#76622e", "#93803c", "#ad9a4c"]))
    viva = chao & (np.abs(np.sqrt(np.clip(Y - 204, 0, None)) * 2.4 - fila) < 0.1 + 0.06 * prof)
    c.r(viva, np.clip(0.15 + 0.2 * ruido(3404, 2), 0, 0.999), GRAMA)
    g = np.random.default_rng(3405)
    for _ in range(170):
        x, y = g.random() * W, 206 + g.random() ** 1.3 * 56
        r = 1.0 + (y - 204) / 60 * 3.2
        c.m(elip(x + r * 0.4, y + r * 0.6, r * 1.1, r * 0.3), "#000000", 0.3)
        bola = elip(x, y - r * 0.2, r, r * 0.9) | elip(x - r * 0.5, y + r * 0.1, r * 0.7, r * 0.6)
        lado = np.clip((X - x) / r * 0.4 + (y - Y) / r * 0.4 + 0.45, 0, 1)
        c.r(bola, np.clip(0.12 + 0.5 * lado, 0, 0.999), GRAMA)
    rio = np.zeros((H, W), bool)
    for i in range(80):
        t = i / 79
        xr = 120 + 420 * t + 40 * math.sin(t * 7)
        yr = 214 + 22 * math.sin(t * 3.1 + 0.5) ** 2 + 8 * t
        rio |= elip(xr, yr, 3 + 4 * (yr - 204) / 40, 0.9 + (yr - 204) / 40)
    c.r(rio, np.clip(0.6 + 0.25 * (ruido(3406, 6, 1) - 0.5), 0, 0.999), vf.AGUA)
    c.m(rio & (ruido(3407, 3, 1) > 0.7), "#c8d4e0" if PERIODO != "noite" else "#4a5e86", 0.5)
    marcar_sol(chao, 0.55)
    return c


def balaustrada() -> Camada:
    """A balaustrada do terraço: corrimão de pedra com a face de cima clara, balaústres torneados em vaso, pedestais
    de tempo em tempo, rodapé e a sombra de cada peça."""
    c = Camada()
    sx, sy, sz = SOL3[PERIODO]
    trilho = rect(0, 234, 596, 241)
    alvenaria(c, trilho, X, Y - 234, 16, 7, 0.5, 3501, MURO, escorrido=0.3)
    c.m(trilho & (Y < 236), MURO[6], 0.8)
    c.m(trilho & (Y == 240), MURO[1], 0.9)
    rod = rect(0, 255, 596, 262)
    alvenaria(c, rod, X, Y - 255, 18, 7, 0.42, 3502, MURO, escorrido=0.3, musgo_y=258)
    c.m(rod & (Y == 255), MURO[6], 0.7)
    for i, xb in enumerate(range(3, 596, 7)):
        if i % 11 == 0:
            ped = rect(xb - 3, 234, xb + 6, 262)
            alvenaria(c, ped, X - xb, Y - 234, 9, 7, 0.52, 3503 + i, MURO, escorrido=0.4)
            c.m(rect(xb - 4, 232, xb + 7, 235), MURO[6])
            c.m(rect(xb - 4, 234, xb + 7, 235), MURO[3])
            continue
        tt = np.clip((Y - 241) / 14, 0, 1)
        r = 1.0 + 1.1 * np.exp(-((tt - 0.62) / 0.2) ** 2) - 0.3 * np.exp(-((tt - 0.22) / 0.08) ** 2)
        bal = (Y >= 241) & (Y < 255) & (np.abs(X + 0.5 - xb - 1) < r)
        v = 0.48 - 0.25 * (X + 0.5 - xb - 1) / np.maximum(r, 0.5) + (hash2(i, 0, 3504) - 0.5) * 0.1
        c.r(bal, np.clip(v, 0, 0.999), MURO)
    m = c.c[:, :, 3] > 0.5
    marcar_sol(m, np.clip(0.1 + 0.8 * sz, 0.05, 1))
    marcar_sol(m & (Y < 236), max(0.0, -sy) + 0.1)
    return c


def terraco() -> Camada:
    """O terraço de lajes em perspectiva: cada laje com tom, chanfro e desgaste, capim nas juntas, o caminho gasto no
    meio e, nas variantes com queda, as lajes partidas onde a aduela bateu."""
    c = Camada()
    fx, fy = FUGA
    chao = Y >= CHAO_Y
    dy = np.maximum(Y + 0.5 - fy, 1)
    prof = 1000 / dy
    fila = np.floor(prof / 1.15)
    a = (X + 0.5 - fx) / dy
    larg = 0.42
    col = np.floor((a + (fila % 2) * larg * 0.5 + hash2(fila, 0, 3601) * 0.12) / larg)
    jh = fila != np.roll(fila, 1, 0)
    jv = col != np.roll(col, 1, 1)
    tom = (hash2(col, fila, 3602) - 0.5) * 0.2
    v = 0.56 + tom + (fbm(3603, 6) - 0.5) * 0.16
    v = v + 0.12 * np.exp(-(((X - 452) / 90) ** 2)) * (Y > 300)        # o caminho gasto até a coluna
    v = np.where(np.roll(jh, 1, 0), v + 0.08, v)
    v = np.where(jh | jv, v - 0.34, v)
    v = np.where(np.abs(fbm(3604, 9, 4) - 0.5) < 0.008, v - 0.25, v)
    if VARIANTE >= 1:                                                    # lajes partidas pelo impacto
        qx, qy = QUEDA[0], QUEDA[1] + 14
        ang = np.arctan2(Y - qy, (X - qx) * 0.45)
        dist = np.hypot((X - qx) * 0.45, Y - qy)
        raio = (np.abs(np.sin(ang * 5 + 0.8 * fbm(3605, 3))) < 0.06) & (dist < 13) & (dist > 3)
        v = np.where(raio, v - 0.3, v)
        v = np.where(dist < 5, v - 0.12, v)
    c.r(chao, np.clip(v, 0, 0.999), LAJE)
    capim = chao & (jh | jv) & (fbm(3606, 3) > 0.55)
    c.r(capim, np.clip(0.3 + 0.4 * ruido(3607, 1), 0, 0.999), GRAMA, a=0.9)
    g = np.random.default_rng(3608)
    for _ in range(140):                                                # tufos de capim nas juntas
        x, y = g.random() * W, CHAO_Y + 4 + g.random() ** 0.7 * 94
        hh = 1 + (y - CHAO_Y) / 25 + g.random() * 2
        c.m(traco([(x, y), (x + (g.random() - 0.5) * 2, y - hh)]), GRAMA[int(2 + g.random() * 4)], 0.9)
    marcar_sol(chao, max(0.0, -SOL3[PERIODO][1]) * 0.9 + 0.1)
    return c


def ciprestes() -> Camada:
    """O lado calmo: dois ciprestes e um banco de pedra no terraço, escuros e de pouco contraste."""
    c = Camada()
    for (xc, base, alt, larg, s) in ((46, 272, 176, 15, 3701), (92, 266, 140, 12, 3702), (148, 262, 96, 9, 3703)):
        t = np.clip((Y - (base - alt)) / alt, 0, 1)
        perfil = larg * (np.sin(t * math.pi * 0.62) ** 0.8) * (0.9 + 0.25 * ruido(s, 2, 3))
        m = (np.abs(X + 0.5 - xc) < perfil) & (Y > base - alt) & (Y < base)
        tufos = ruido(s + 1, 2.5, 4)
        v = 0.25 + 0.35 * np.clip((X - xc) / larg * -0.5 + 0.5, 0, 1) * tufos + 0.15 * tufos
        c.r(m, np.clip(v, 0, 0.999), CIPRESTE)
        c.m(rect(xc - 1, base - 4, xc + 2, base + 1), MADEIRA[1])
    marcar_sol(c.c[:, :, 3] > 0.5, 0.2)
    return c


def penhasco() -> Camada:
    """O penhasco da direita, onde a escora se apoia: rocha em facetas com estratos, o encontro de cantaria, hera."""
    c = Camada()
    sx, sy, sz = SOL3[PERIODO]
    borda = 597 + 7 * np.sin(Y / 23) + 5 * ruido(3801, 1, 9) - 4 * np.clip((Y - 230) / 40, 0, 1)
    m = X > borda
    # Rocha em lascas: blocos de faceta (tom chapado por faceta, quina clara em cima e à esquerda, fenda escura).
    fy_ = np.floor((Y + 9 * ruido(3802, 6, 30)) / 13)
    fx_ = np.floor((X + 5 * fy_ + 6 * ruido(3803, 9, 6)) / 11)
    tom = hash2(fx_, fy_, 3804)
    v = 0.28 + 0.26 * tom + (fbm(3805, 4) - 0.5) * 0.12
    topo = fy_ != np.roll(fy_, 1, 0)
    lado = fx_ != np.roll(fx_, 1, 1)
    v = np.where(np.roll(topo, 1, 0) | np.roll(topo, 2, 0), v + 0.14, v)
    v = np.where(np.roll(lado, 1, 1), v + 0.08, v)
    v = np.where(topo | lado, v - 0.3, v)
    v = v + 0.16 * (X - borda < 2.5)
    c.r(m, np.clip(v, 0, 0.999), ROCHA)
    marcar_sol(m, np.clip(0.2 + 0.6 * sz - 0.4 * sx * (X - borda < 4), 0.05, 1))
    marcar_sol(m & (np.roll(topo, 1, 0) | np.roll(topo, 2, 0)), max(0.0, -sy) * 0.8 + 0.1)
    enc = rect(600, 0, 640, 46) & m
    alvenaria(c, enc, X - 600, Y, 10, 6.5, 0.5, 3805, ARENITO, escorrido=0.4)
    marcar_sol(enc, np.clip(0.1 + 0.8 * sz, 0.05, 1))
    hera = m & (fbm(3806, 4) > 0.6) & (Y > 60) & (X - borda < 14 + 20 * fbm(3808, 8))
    c.r(hera, np.clip(0.15 + 0.6 * ruido(3807, 1.4), 0, 0.999), FOLHA, a=0.95)
    return c


def queda() -> Camada:
    """A aduela que caiu (anel-1 e anel-2), rachada em duas, com lascas; no anel-2 também o entulho do trecho que
    cedeu."""
    c = Camada()
    if VARIANTE == 0:
        return c
    qx, qy = QUEDA
    # A própria aduela das 9 horas, pintada como no anel, deitada sobre o extradorso e um pouco tombada.
    v12 = polar_pt(TH0 + K_FALTA * DTH, R_MEIO)
    a = pintar_peca(c, {K_FALTA}, math.radians(-74), v12, (qx - v12[0], qy - v12[1]), racha_extra=(K_FALTA,))
    # A fenda que a partiu em duas, de cima a baixo, com a borda de baixo clara (a quebra) e uma lasca solta.
    fenda = [(qx - 1, qy - 16), (qx + 1.5, qy - 8), (qx - 1.5, qy - 1), (qx + 1, qy + 6), (qx - 0.5, qy + 15)]
    c.m(traco(fenda, 2) & a, "#0a0706", 0.95)
    c.m(traco([(x + 1.5, y) for x, y in fenda], 1) & a, ARENITO[6], 0.45)
    canto = poly([(qx + 9, qy - 14), (qx + 17, qy - 12), (qx + 13, qy - 6)]) & a
    c.m(canto, "#0a0706", 0.85)
    g = np.random.default_rng(3905)
    lascas = 14 if VARIANTE == 1 else 40
    for i in range(lascas):
        if VARIANTE == 2 and i >= 14:
            x, y = 370 + g.random() * 70, 318 + g.random() ** 1.5 * 22
            r = 1.2 + g.random() * 3.2
        else:
            x, y = qx + (g.random() - 0.5) * 60, qy + 10 + g.random() * 14
            r = 0.8 + g.random() * 2.2
        pd = poly([(x + r * math.cos(t) * (0.7 + 0.5 * g.random()), y + r * 0.7 * math.sin(t) * (0.7 + 0.5 * g.random()))
                   for t in np.linspace(0, 2 * math.pi, 6, endpoint=False)])
        c.r(pd, np.clip(0.3 + 0.35 * (Y < y) + 0.15 * g.random() + 0.0 * X, 0, 0.999), ARENITO)
        marcar_sol(pd, 0.5)
    if VARIANTE == 2:                                   # um bloco maior e pó assentado
        mt = elip(404, 332, 22, 4)
        c.r(mt, np.clip(0.55 + 0.2 * fbm(3906, 3), 0, 0.999), ARENITO, a=0.55)
        marcar_sol(mt, 0.7)
    return c


def frente() -> Camada:
    """Primeiro plano (desfocado): capim alto e pedras nos dois cantos de baixo."""
    c = Camada()
    g = np.random.default_rng(4001)
    c.r(poly([(0, 340), (40, 334), (70, 346), (80, 360), (0, 360)]), np.clip(0.2 + 0.2 * fbm(4002, 4), 0, 0.999), ROCHA)
    for _ in range(260):
        x = g.random() * 150 if g.random() < 0.6 else 560 + g.random() * 80
        y = 344 + g.random() * 18
        hh = 6 + g.random() * 20
        c.m(traco([(x, y), (x + (g.random() - 0.5) * 8, y - hh)]), GRAMA[int(1 + g.random() * 4)], 0.95)
    return c


def braseiros(c: Camada, e: Camada, k: float) -> None:
    """Braseiros de ferro em tripé: bacia de grade com aro, as brasas e o fogo."""
    for (x, y) in BRASAS:
        for dx in (-5, 0, 5):
            c.m(traco([(x, y - 3), (x + dx * 1.5, y + 14)], 1), FERRO[3])
            c.p(x + dx * 1.5, y + 14, FERRO[5])
        c.m(elip(x, y - 4, 8, 3.4) & (Y >= y - 4), FERRO[2])
        c.m(rect(x - 8, y - 6, x + 9, y - 4), FERRO[5])
        c.m(rect(x - 8, y - 6, x + 9, y - 5), FERRO[6])
        for xx in range(x - 6, x + 7, 3):
            c.m(rect(xx, y - 4, xx + 1, y), FERRO[5], 0.9)
        e.m(elip(x, y - 6, 6.6, 1.8), "#c03a10", min(1, k + 0.3))
        if k > 0:
            e.m(elip(x, y - 11, 4.6, 6.4) & (Y < y - 5), "#ff7a2a", k)
            e.m(elip(x - 0.6, y - 12, 3.0, 5.0) & (Y < y - 6), "#ffc450", k)
            e.m(elip(x, y - 9, 1.5, 2.6), "#fff4d0", k)
        marcar_sol(c.c[:, :, 3] > 0.5, 0.5)


# ─────────────────────────────── Montagem ───────────────────────────────
def sombra_no_chao(estrut: np.ndarray, frente_: bool, m: float, s: float) -> np.ndarray:
    """Sombra das estruturas no terraço: cada pixel do chão olha a altura h que o raio de sol cruza sobre a sua
    linha e pergunta se ali há pedra (sombra para a frente com o sol atrás, para trás com o sol na frente)."""
    yb = BASE_Y
    dy = (Y - yb) if frente_ else (yb - Y)
    h = np.clip(dy, 0, None) * m
    ys = np.clip((yb - h).astype(np.int32), 0, H - 1)
    xs = np.clip((X + (-1 if frente_ else 1) * h * s).astype(np.int32), 0, W - 1)
    som = estrut[ys, xs] * (dy > 0) * (Y >= CHAO_Y)
    return desfocar(som[:, :, None].astype(np.float32), 1.4)[:, :, 0]


def montar() -> Image.Image:
    global SOL
    SOL = np.zeros((H, W), np.float32)
    P = PERIODO
    vf.PERIODO = P
    vf.SOL_POS = SOL_POS
    cfg = {
        "manha": dict(amb="#a8b4ca", k_amb=0.68, sol="#fff0d6", k_sol=0.85, nevoa="#c4d2e4", k_nevoa=0.32,
                      quente="#fff2dc", fria="#1e3a62", raios=0.12, fogo=0.0, lant=0.0, poca=0.1, rim=0.22,
                      sombra=(False, 1.4, 0.5, 0.8)),
        "tarde": dict(amb="#9a7486", k_amb=0.78, sol="#ffa45a", k_sol=1.0, nevoa="#e89a78", k_nevoa=0.36,
                      quente="#ffcf90", fria="#2a1a3a", raios=0.7, fogo=0.55, lant=0.6, poca=0.55, rim=0.85,
                      sombra=(True, 3.0, 0.08, 0.75)),
        "noite": dict(amb="#3a4c82", k_amb=0.58, sol="#8aa6ee", k_sol=0.45, nevoa="#1a2648", k_nevoa=0.4,
                      quente="#ffd8a0", fria="#0a1630", raios=0.0, fogo=1.0, lant=1.0, poca=1.15, rim=0.18,
                      sombra=(False, 1.5, -0.4, 0.5)),
    }[P]

    ceu1 = vf.ceu()
    c_longe, c_perto = vf.montanhas()
    c_vale = vale()
    c_bal = balaustrada()
    c_terr = terraco()
    c_cip = ciprestes()
    c_pen = penhasco()
    c_anel, e_anel = anel()
    c_bra, e_bra = Camada(), Camada()
    braseiros(c_bra, e_bra, cfg["fogo"])
    c_queda = queda()
    c_frente = frente()

    # ── Céu e cordilheiras, com perspectiva aérea.
    nevoa = hexa(cfg["nevoa"])
    img = ampliar(ceu1)
    for cam, r, kn in ((c_longe, 1.6, 0.4), (c_perto, 1.1, 0.22)):
        a = desfocar_rgba(ampliar(cam.c), r)
        a[:, :, :3] = a[:, :, :3] * (1 - kn) + nevoa * kn
        img = sobre(img, a)
    ceu_aberto = 1 - np.clip(desfocar_rgba(ampliar(c_longe.c), 1.6)[:, :, 3], 0, 1)

    # ── Albedo dos planos iluminados, com a profundidade de campo.
    alb = np.zeros_like(img)
    alfa = np.zeros(img.shape[:2], np.float32)
    longe_k = np.zeros(img.shape[:2], np.float32)
    for cam, r in ((c_vale, 0.9), (c_bal, 0.45), (c_terr, 0.25), (c_cip, 0.7), (c_pen, 0.3), (c_queda, 0.1),
                   (c_bra, 0.1), (c_anel, 0.0)):
        a = desfocar_rgba(ampliar(cam.c), r)
        alb = sobre(alb, a)
        alfa = np.maximum(alfa, a[:, :, 3])
        if cam is c_vale:
            longe_k = np.maximum(longe_k, a[:, :, 3])
        else:
            longe_k = longe_k * (1 - a[:, :, 3])

    # ── Sombra projetada no terraço e oclusão de contato.
    frente_, m, s, k_som = cfg["sombra"]
    estr = np.clip(ESTRUT + c_pen.c[:, :, 3] * 0, 0, 1)
    som = sombra_no_chao(estr, frente_, m, s) * (c_terr.c[:, :, 3] > 0.5) * (1 - (c_anel.c[:, :, 3] > 0.5))
    SOL = SOL * (1 - k_som * som)
    ao = Camada()
    ao.m(elip(CX, BASE_Y + 1, 44, 3), "#000000", 0.6)
    ao.m(elip(CX, 236, 60, 2), "#000000", 0.0)
    for (x, y) in BRASAS:
        ao.m(elip(x, y + 15, 10, 2), "#000000", 0.5)
    if VARIANTE >= 1:
        ao.m(elip(QUEDA[0], QUEDA[1] + 13, 26, 4), "#000000", 0.55)
    if VARIANTE == 2:
        ao.m(elip(404, 333, 26, 4), "#000000", 0.35)
    ao.m(rect(0, CHAO_Y, 600, CHAO_Y + 3), "#000000", 0.45)

    # ── Luz: ambiente + sol pelas faces que o encaram + poças dos braseiros e da lanterna.
    sol3 = desfocar(ampliar(SOL[:, :, None]), 0.7)[:, :, 0]
    luz = np.zeros_like(img) + hexa(cfg["amb"]) * cfg["k_amb"]
    luz += sol3[:, :, None] * hexa(cfg["sol"]) * cfg["k_sol"]
    luzes = [((BRASAS[0][0], BRASAS[0][1] - 8), 80, cfg["fogo"], "#ff8a38"),
             ((BRASAS[1][0], BRASAS[1][1] - 8), 80, cfg["fogo"], "#ff8a38"),
             ((LANTERNA[0], LANTERNA[1] + 5), 95, cfg["lant"], "#ffa050")]
    for i, ((x, y), raio, k, cor) in enumerate(luzes):
        poca = luz_de_chama(x, y, raio, 0.9, 41 + i) * k * cfg["poca"]
        luz += (poca * 1.3)[:, :, None] * hexa(cor)
    lit = alb * luz * (1 - desfocar_rgba(ampliar(ao.c), 5)[:, :, 3:4])
    lk = (longe_k * cfg["k_nevoa"] * 0.9)[:, :, None]
    lit = lit * (1 - lk) + nevoa * hexa(cfg["amb"]) * 1.3 * lk
    img = img * (1 - alfa[:, :, None]) + lit * alfa[:, :, None]
    ceu_aberto = ceu_aberto * (1 - alfa)

    # ── Contraluz nas bordas voltadas para o sol (ou a lua).
    sx, sy = SOL_POS[P]
    rim = np.zeros((H, W), np.float32)
    ordem = [c_vale, c_bal, c_terr, c_cip, c_pen, c_queda, c_bra, c_anel]
    for i, cam in enumerate(ordem):
        if cam in (c_vale, c_terr):
            continue
        vis = np.ones((H, W), np.float32)
        for depois in ordem[i + 1:]:
            vis *= 1 - np.clip(depois.c[:, :, 3], 0, 1)
        rim = np.maximum(rim, borda_para(cam.c[:, :, 3], sx, sy) * vis * (1.0 if cam is c_anel else 0.5))
    rim3 = desfocar(ampliar(rim[:, :, None]), 0.6)[:, :, 0]
    img += (rim3 * cfg["rim"])[:, :, None] * hexa(cfg["sol"] if P != "noite" else "#9ab4ff")
    if P == "tarde":                                    # o vão do anel em brasa: o sol beija o intradorso
        perto_sol = np.exp(-(((XA - sx) / 70) ** 2 + ((YA - sy) / 60) ** 2))
        brilho = desfocar(ampliar(rim[:, :, None]), 2.0)[:, :, 0] * perto_sol
        img += (brilho * 0.8)[:, :, None] * hexa("#ffb060")

    # ── Emissivos: lanterna e braseiros, com halo.
    for ecam, r, ganho, kh in ((e_anel, 0.3, 1.1 * max(cfg["lant"], 0.12), 0.9), (e_bra, 0.3, 1.1, 0.8)):
        em = desfocar_rgba(ampliar(ecam.c), r)
        img = img * (1 - em[:, :, 3:4]) + em[:, :, :3] * em[:, :, 3:4] * ganho
        hh = em[:, :, :3] * em[:, :, 3:4]
        img += (desfocar(hh, 5) * 0.8 + desfocar(hh, 22) * 0.7) * ganho * kh

    # ── Raios de sol, névoa do vale e do horizonte.
    if cfg["raios"] > 0:
        cl = np.clip(ampliar(ceu1).mean(2) * ceu_aberto - 0.55, 0, None)
        raios = raios_de_sol(cl.astype(np.float32), sx, sy)
        img += raios[:, :, None] * hexa(cfg["sol"]) * cfg["raios"] * 2.2
    neb = fbm(4101, 30, 3) * np.exp(-((Y - 212) / 8) ** 2)
    neb3 = desfocar(ampliar(neb[:, :, None]), 6)[:, :, 0]
    img = img * (1 - neb3[:, :, None] * 0.3) + nevoa * neb3[:, :, None] * 0.3 * (1.2 if P != "noite" else 0.9)
    horiz = np.exp(-((YA - 205) / 14) ** 2) * (0.1 if P == "manha" else 0.2) * (1 - alfa * (YA > 232))
    img = img * (1 - horiz[:, :, None]) + nevoa * horiz[:, :, None]

    # ── Poeira: grãos dourados no ar (todas) e, no anel-2, a nuvem de pó e as pedrinhas caindo do trecho que cedeu.
    g = np.random.default_rng(97)
    luzpo = np.clip(sol3 * 0.6 + 0.4, 0, 1)
    po = np.zeros(img.shape[:2], np.float32)
    for _ in range(420):
        x, y = int(g.random() * W * ESC), int((120 + g.random() * 220) * ESC)
        if x > W * ESC * 0.42 and y < H * ESC - 2:
            tam = 1 if g.random() < 0.7 else 2
            po[y:y + tam, x:x + tam] += 0.4 + g.random() * 0.6
    img += desfocar(np.clip(po, 0, 1)[:, :, None], 0.6) * hexa(cfg["sol"]) * 0.35 * luzpo[:, :, None] * (0.4 if P == "noite" else 1)
    if VARIANTE == 2:
        alpha, piv, desl = transf_cede()
        ponta = aplicar(polar_pt(TH0 + 12.5 * DTH, R_MEIO), alpha, piv, desl)
        env = np.exp(-(((X - ponta[0]) / 26) ** 2 + ((Y - ponta[1] - 8) / 22) ** 2)) * 0.9
        env += np.exp(-(((X - 392) / 46) ** 2 + ((Y - 326) / 12) ** 2)) * 0.8
        env += np.exp(-(((X - 410) / 18) ** 2 + ((Y - 90) / 14) ** 2)) * 0.4      # da junta que rompeu
        nuvem = np.clip(env * (0.45 + 0.9 * fbm(4201, 10, 4)) - 0.18, 0, 0.75)
        n3 = desfocar(ampliar(nuvem[:, :, None]), 4)[:, :, 0]
        cor_p = {"manha": "#d8c8ac", "tarde": "#f0a868", "noite": "#5a5a78"}[P]
        lp = 0.45 + 0.6 * np.clip(luz.mean(2), 0, 1.3)
        img = img * (1 - n3[:, :, None] * 0.6) + hexa(cor_p) * (n3 * lp * 0.6)[:, :, None]
        if P == "tarde":
            img += (n3 * np.exp(-(((XA - sx) / 120) ** 2 + ((YA - sy) / 120) ** 2)) * 0.5)[:, :, None] * hexa("#ffb060")
        pd = np.zeros(img.shape[:2], np.float32)
        for _ in range(26):
            x = (ponta[0] + (g.random() - 0.5) * 26) * ESC
            y0 = (ponta[1] + 6 + g.random() * 150) * ESC
            if y0 > (BASE_Y + 6) * ESC:
                continue
            tam = 2 + int(g.random() * 3)
            pd[int(y0):int(y0) + tam + 4, int(x):int(x) + tam] += np.linspace(0.3, 1, tam + 4)[:, None]
        img = img * (1 - np.clip(pd, 0, 1)[:, :, None] * 0.75) + np.clip(pd, 0, 1)[:, :, None] * hexa("#3a2a20") * 0.3

    # ── Faíscas dos braseiros.
    fa = np.zeros(img.shape[:2], np.float32)
    for (x0, y0) in BRASAS:
        for _ in range(22):
            x = int((x0 + (g.random() - 0.5) * 12) * ESC)
            y = int((y0 - 10 - g.random() ** 0.7 * 44) * ESC)
            fa[y:y + 2, x:x + 2] += 0.5 + g.random() * 0.5
    img += desfocar(np.clip(fa, 0, 1)[:, :, None], 0.6) * hexa("#ffb050") * cfg["fogo"] * 0.9

    # ── Primeiro plano desfocado e escurecido.
    fr = desfocar_rgba(ampliar(c_frente.c), 8)
    esc = {"manha": 0.3, "tarde": 0.2, "noite": 0.12}[P]
    img = sobre(img, fr * np.array([esc, esc, esc * 1.05, 1], np.float32))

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
    calma = np.clip((0.45 - xn) / 0.17, 0, 1)[:, :, None]
    media = desfocar_f(np.clip(img, 0, 1.3), 18)
    img = media + (img - media) * (1 - 0.45 * calma)
    img *= 1 - {"manha": 0.5, "tarde": 0.26, "noite": 0.15}[P] * calma
    v = (xn - 0.64) ** 2 * 1.0 + (YS / (H * ESC) - 0.46) ** 2 * 1.2
    img *= (1 - np.clip(v - 0.08, 0, 1) * 0.75)[:, :, None]
    img += (g.random(img.shape[:2]).astype(np.float32)[:, :, None] - 0.5) * 0.02
    return Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8))


def pontos() -> None:
    """Imprime, em pixels de 1920 x 1080, os centros das rupturas (para o docstring e o motor do vídeo)."""
    r1 = polar_pt(TH0 + K_FALTA * DTH, R_MEIO)
    r2 = polar_pt(junta_ang(J_A), R_MEIO)
    alpha, piv, desl = transf_cede()
    meio = polar_pt(TH0 + 13.5 * DTH, R_MEIO)
    cedido = aplicar(meio, alpha, piv, desl)
    jb = polar_pt(junta_ang(J_B), R_MEIO)
    f = lambda p: (round(p[0] * ESC), round(p[1] * ESC))  # noqa: E731
    print("ruptura 1:", f(r1), "| ruptura 2:", f(r2), "| trecho cedido:", f(meio), "->", f(cedido),
          "| junta B:", f(jb), "| aduela caída:", f(QUEDA))


def main() -> None:
    global PERIODO, VARIANTE
    PASTA.mkdir(parents=True, exist_ok=True)
    horas = [a for a in sys.argv[1:] if a in PERIODOS] or list(PERIODOS)
    vars_ = [int(a) for a in sys.argv[1:] if a in ("0", "1", "2")] or list(VARIANTES)
    pontos()
    for var in vars_:
        VARIANTE = var
        for p in horas:
            PERIODO = p
            img = montar()
            nome = f"anel-{var}-{p}"
            img.save(PASTA / f"{nome}.webp", quality=85, method=6)
            img.resize((960, 540), Image.LANCZOS).save(PASTA / f"{nome}-960.webp", quality=84, method=6)
            print(nome, (PASTA / f"{nome}.webp").stat().st_size // 1024, "KB,",
                  (PASTA / f"{nome}-960.webp").stat().st_size // 1024, "KB (960)")


if __name__ == "__main__":
    main()
