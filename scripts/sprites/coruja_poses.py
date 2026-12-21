"""Poses novas da coruja cinza (30/11/2026): a mesma coruja do Tales, em dez situações novas do site.

A coruja é o desenho do Tales no PixelLab (scripts/sprites/coruja_nova.py → public/pixel/mascote/coruja-nova.png,
quadros de 44 x 32, 5 por linha, paleta de 48 cores). Para as poses novas parecerem da mesma mão, este script não
inventa outra coruja: parte sempre de um quadro dele (parada, acenando ou voando), troca só o que a pose pede (olhos,
uma asa, a lanterna) e desenha os objetos novos pixel a pixel, com as cores da própria folha (nenhuma cor nova), o
mesmo contorno preto de 1 px e a mesma luz (de cima e da esquerda, sombra embaixo à direita).

Saída: public/pixel/mascote/coruja-poses.png (31 linhas de 5 quadros de 44 x 32, a mesma grade da original), na ordem
de LINHAS abaixo (a mesma de LINHAS_CORUJA_POSES em src/biblioteca/sala/CorujaPixel.tsx):

  0 apontando     a asa estendida para cima e para a direita, a ponta dá dois toques e brilha (professora mostrando)
  1 comemorando   pulo com as duas asas abertas, olhos fechados de alegria, faíscas douradas
  2 pensando      a ponta da asa no queixo, olhar para cima e um "?" dourado que sobe e desce
  3 consolando    olhar meigo, a asa estendida baixa oferecendo um coraçãozinho dourado que pulsa (para o erro)
  4 livro         segurando um livro aberto no peito, olhando para baixo; a página vira no meio da animação
  5 capelo        o capelo de formatura em cima do capuz, com a borla dourada balançando
  6 cafe          a xícara na asa, o vapor subindo; no meio ela leva a xícara ao bico e fecha os olhos
  7 voo-curto     o voo curto (um pulinho com as asas), sem a lanterna, com poeira na saída e na chegada
  8 assistindo    sentada diante de uma telinha com o botão de play; a luz azul da tela pega no rosto
  9 piscando      a parada viva: respira e pisca uma vez
 10 pipoca        o balde de pipoca listrado; leva uma pipoca ao bico e fecha os olhos (01/12/2026, seção de vídeos)
 11 fones         fones de ouvido sobre o capuz, balançando no ritmo com notinhas douradas
 12 anotando      o caderninho de couro e o lápis correndo a linha, olhando para baixo
 13 claquete      a claquete de cinema: a régua abre, bate com uma faísca e abre de novo
 14 cochilando    de fones, olhos fechados, a cabeça pende devagar e os "z" dourados sobem (vídeo pausado há tempo)
 15 alarme        susto: pula, as penas do capuz se arrepiam, a asa no alto, olhos arregalados e um "!" vermelho que
                  pisca à esquerda (09/12/2026, vídeos de aula: a armadilha da prova)
 16 lupa          a lupa de latão diante do olho direito, que aparece enorme pela lente; a lupa varre devagar, a pupila
                  corre e pisca, o outro olho apertado (investigando, diagnóstico diferencial)
 17 relogio       o relógio de bolso de ouro aberto na asa, a tampa aberta ao lado; o ponteiro dos minutos anda e a
                  corrente com o berloque balança embaixo (tempo, prazos, linha do tempo)
 18 radiografia   a asa erguida segura uma chapa de raio-x de joelho (azul-escura, osso branco, fratura na tíbia); uma
                  faixa de luz atravessa a chapa e a luz azul pega no rosto (imagem)
 19 martelinho    o martelinho de reflexo: no alto, desce, bate perto do joelho com uma faísca, o pé chuta no reflexo
                  (exame físico)
 20 carimbo       o carimbo com tinta dourada sobe, desce e bate no papel; ao levantar, a marca dourada brilha
                  (verdadeiro ou falso, o veredito)
 21 degrau        subindo uma escada de carvalho aos pulinhos: agacha, salta com as asas abertas e assenta no degrau
                  de cima; a câmera acompanha (a escada desce um degrau por volta), então o laço não tem emenda
 22 corrimao      subindo devagar com a asa no corrimão de nogueira: cada pé pisa no degrau que está embaixo dele (o
                  direito chega primeiro no de cima), os balaústres passam e o reflexo corre no corrimão
 23 juiza        de toga escura (o corpo e a manga com as dobras da luz, o colarinho branco de duas tiras e o fecho de
                  ouro), batendo o martelinho de juiz de nogueira com cintas de latão na base redonda de madeira: no
                  alto, descendo, a batida com a faísca e a poeira, o quique e de volta (10/12/2026, vídeos: veredito)
 24 transferidor  o transferidor de latão erguido pela asa junto do olho direito (o esquerdo apertado): a cabeça e o
                  transferidor tombam juntos, o braço de aço abre até o ângulo, a faísca acende na marca e o olho que
                  mede pisca (ângulos: Cobb, Baumann, glenopolar)

As linhas 15 a 24 seguem a mesma regra (a escada, o corrimão, a toga, o martelo e o transferidor são objetos: alfa 254). A única cor de fora da folha é o vermelho do cachecol de Natal da própria
coruja (VERMELHO abaixo), só no "!" do alarme e na borracha do martelinho.

Depois: python3 scripts/natal/coruja_cachecol.py --poses (versão de Natal) e python3 scripts/sprites/luz_bichos.py
(mapas de luz). Prévia ampliada: python3 scripts/sprites/coruja_poses.py --previa PASTA
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image

RAIZ = Path(__file__).resolve().parents[2]
FONTE = RAIZ / "public/pixel/mascote/coruja-nova.png"
SAIDA = RAIZ / "public/pixel/mascote/coruja-poses.png"
QW, QH, NQ = 44, 32, 5
LINHAS = ["apontando", "comemorando", "pensando", "consolando", "livro", "capelo", "cafe", "voo-curto", "assistindo", "piscando",
          "pipoca", "fones", "anotando", "claquete", "cochilando",
          "alarme", "lupa", "relogio", "radiografia", "martelinho", "carimbo",
          "degrau", "corrimao",
          "juiza", "transferidor"]
ORIGEM = {"parada": 0, "andando": 1, "voando": 2, "pousando": 3, "lendo": 4, "dormindo": 5, "acenando": 6, "olhando": 7}

FOLHA = np.array(Image.open(FONTE).convert("RGBA"))
# A paleta da folha do Tales, da cor mais escura para a mais clara (48 cores). Todo pixel novo sai daqui.
_cores = sorted({tuple(int(v) for v in p[:3]) for p in FOLHA.reshape(-1, 4) if p[3] > 0}, key=sum)
PAL = np.array(_cores, np.uint8)
assert len(PAL) == 48, len(PAL)

# Letras dos desenhos à mão (índice na paleta acima). Cinzas da asa e do capuz, marrons do xale e da capa, ouros da
# lanterna e da fivela, azuis do capuz.
LETRA = {
    "K": 0, "k": 1, "d": 3, "e": 6, "f": 10, "g": 13, "h": 16, "i": 19, "j": 22, "l": 27, "m": 30, "n": 35, "o": 38,
    "p": 41, "q": 44, "r": 47,
    "A": 2, "B": 4, "C": 7, "D": 9, "E": 12, "F": 14, "G": 17, "H": 21, "I": 23, "J": 29, "L": 32, "M": 37, "N": 42,
    "O": 45, "b": 11, "c": 5,
    "P": 18, "Q": 20, "R": 25, "S": 33, "T": 36, "U": 39, "V": 43, "W": 46,
    "X": 8, "Y": 24, "Z": 26, "z": 31,
}


def quadro(linha: str, k: int) -> np.ndarray:
    l = ORIGEM[linha]
    return FOLHA[l * QH:(l + 1) * QH, k * QW:(k + 1) * QW].copy()


# A única exceção à paleta: o vermelho do cachecol de Natal da mesma coruja (scripts/natal/coruja_cachecol.py), do mais
# escuro ao mais claro, só no "!" do alarme e na borracha do martelinho de reflexo (09/12/2026).
VERMELHO = {"1": (52, 6, 10), "2": (86, 12, 18), "3": (124, 20, 26), "4": (162, 30, 34), "5": (200, 46, 44),
            "6": (232, 80, 66), "7": (252, 132, 108)}


def rgb(letra: str) -> np.ndarray:
    if letra in VERMELHO:
        return np.array(VERMELHO[letra], np.uint8)
    return PAL[LETRA[letra]]


def cor(letra: str) -> np.ndarray:
    return np.array([*rgb(letra), 255], np.uint8)


def pinta(f: np.ndarray, y: int, x: int, letra: str) -> None:
    if 0 <= y < QH and 0 <= x < QW:
        if letra == "_":
            f[y, x] = 0
        else:
            f[y, x] = cor(letra)


def desenho(f: np.ndarray, y0: int, x0: int, arte: str, alfa: int = 255) -> None:
    """Carimba um desenho em letras ('.' é transparente, '_' apaga). `alfa` < 255 mistura com o que está embaixo
    (só para o vapor e a luz da tela)."""
    for dy, linha in enumerate(arte.strip("\n").split("\n")):
        for dx, ch in enumerate(linha):
            if ch in " .":
                continue
            y, x = y0 + dy, x0 + dx
            if not (0 <= y < QH and 0 <= x < QW):
                continue
            if ch == "_":
                f[y, x] = 0
            elif alfa >= 255 or f[y, x, 3] == 0:
                f[y, x] = cor(ch)
                if alfa < 255:
                    f[y, x, 3] = alfa
            else:
                a = alfa / 255
                f[y, x, :3] = np.round(f[y, x, :3] * (1 - a) + rgb(ch) * a).astype(np.uint8)


def desloca(f: np.ndarray, dy: int, dx: int) -> np.ndarray:
    g = np.zeros_like(f)
    ys, xs = slice(max(0, dy), QH + min(0, dy)), slice(max(0, dx), QW + min(0, dx))
    yo, xo = slice(max(0, -dy), QH + min(0, -dy)), slice(max(0, -dx), QW + min(0, -dx))
    g[ys, xs] = f[yo, xo]
    return g


def regiao(f: np.ndarray, y0: int, y1: int, x0: int, x1: int, dy: int, dx: int) -> None:
    """Move um pedaço (linhas y0..y1, colunas x0..x1) de dy, dx, sem apagar o que fica atrás dele."""
    pedaco = f[y0:y1 + 1, x0:x1 + 1].copy()
    f[y0:y1 + 1, x0:x1 + 1][pedaco[..., 3] > 0] = 0
    for yy in range(pedaco.shape[0]):
        for xx in range(pedaco.shape[1]):
            if pedaco[yy, xx, 3]:
                y, x = y0 + yy + dy, x0 + xx + dx
                if 0 <= y < QH and 0 <= x < QW:
                    f[y, x] = pedaco[yy, xx]


def contornar(f: np.ndarray) -> None:
    """Fecha o contorno preto de 1 px onde um pixel pintado encosta no vazio sem contorno (depois de apagar algo)."""
    a = f[..., 3] > 0
    escuro = a & (f[..., :3].astype(int).sum(-1) < 120)
    p = np.pad(a, 1)
    vizinho_vazio = ~p[:-2, 1:-1] | ~p[2:, 1:-1] | ~p[1:-1, :-2] | ~p[1:-1, 2:]
    borda = a & vizinho_vazio & ~escuro
    f[borda] = cor("K")


# ---------------------------------------------------------------- olhos da coruja parada (quadro 0 da linha parada)
# Olho esquerdo (o que tem a íris amarela): linhas 10-11, colunas 22-23. Olho direito (íris laranja, de perfil):
# (10,27), (11,26), (11,27). O bico fica em (12,24)-(13,25).

def olhos(f: np.ndarray, jeito: str, dy: int = 0, dx: int = 0) -> None:
    def p(y, x, l):
        pinta(f, y + dy, x + dx, l)
    if jeito == "aberto":
        return
    # Apaga os dois olhos (fica o branco do rosto).
    for y, x in ((10, 22), (10, 23), (11, 22), (11, 23), (10, 27), (11, 26), (11, 27)):
        p(y, x, "r")
    p(10, 26, "r")
    if jeito == "fechado":          # piscada: uma linha só
        p(11, 21, "q"); p(11, 22, "k"); p(11, 23, "k"); p(11, 24, "J")
        p(11, 26, "k"); p(11, 27, "k")
    elif jeito == "meio":           # meio da piscada: pálpebra caída, íris embaixo
        p(10, 22, "d"); p(10, 23, "d"); p(11, 22, "U"); p(11, 23, "K")
        p(10, 27, "d"); p(10, 26, "e"); p(11, 26, "S"); p(11, 27, "G")
    elif jeito == "feliz":          # alegria: arco para cima
        p(10, 22, "k"); p(10, 23, "k"); p(11, 21, "d"); p(11, 24, "d")
        p(10, 26, "k"); p(10, 27, "k"); p(11, 28, "d"); p(11, 25, "q")
    elif jeito == "meigo":          # consolo: pálpebra meio baixa e olhar de lado, sem tristeza pesada
        p(10, 21, "q"); p(10, 22, "d"); p(10, 23, "k"); p(11, 22, "U"); p(11, 23, "K")
        p(10, 26, "q"); p(10, 27, "k"); p(11, 26, "S"); p(11, 27, "K")
    elif jeito == "baixo":          # lendo: pálpebra grossa, olhando para baixo
        p(10, 22, "o"); p(10, 23, "o"); p(11, 22, "U"); p(11, 23, "K")
        p(10, 27, "o"); p(11, 26, "S"); p(11, 27, "K")
    elif jeito == "cima":           # pensando: íris no alto do olho
        p(10, 22, "U"); p(10, 23, "K"); p(11, 22, "o"); p(11, 23, "d")
        p(10, 27, "K"); p(10, 26, "S"); p(11, 26, "o"); p(11, 27, "d")


# ---------------------------------------------------------------- objetos e asas desenhados à mão (paleta da folha)

FAISCA_P = """
.U.
UWU
.U.
"""
FAISCA_G = """
..K..
.KUK.
KUWUK
.KUK.
..K..
"""
FAISCA_X = """
U...U
.U.U.
..W..
.U.U.
U...U
"""

INTERROGACAO = """
.KKKK.
KTVVTK
KUKKUK
.KKUTK
..KUK.
..KKK.
..KUK.
..KKK.
"""

CORACAO = [
"""
.K.K.
KUKTK
KTUTK
.KTK.
..K..
""",
"""
.KK.KK.
KTVKTUK
KUWUUTK
.KUUTK.
..KTK..
...K...
""",
]

# A asa de pensar: dobrada para cima, a ponta no queixo (logo abaixo do bico).
ASA_PENSAR = """
.KKK..
KqqoK.
KoonmK
.KmmlK
..KljK
..KjiK
...KiK
...KK.
"""

# A asa do consolo: estendida baixa para a direita, a palma para cima (onde fica o coração).
ASA_CONSOLO = [
"""
..KKKK.......
.KqqqoKKKK...
KqqoonnmmlKKK
KoonmmllljiiK
.KKmlljiKiiK.
...KKiiK.KK..
.....KK......
""",
"""
..KKKK.......
.KqqqoKKK....
KqqoonnmmKK..
KoonmmlllliKK
.KKmlljjiiiiK
...KKiiKiKiK.
.....KK.K.K..
""",
]

# O livro aberto de frente, as páginas em arco, o couro e o friso dourado nas bordas.
LIVRO = """
.KKKKK.KKKKK.
KrrrrrKrrrrrK
KrHHrOKOrHHrK
KrrrrOKOrrrrK
KrHHHOKOHHrrK
KrrrrOKOrrHrK
KNrrrOKOrrrNK
KSEEEEKEEEESK
.KKKKKKKKKKK.
"""
PAGINA = [
    None,
    # a página da direita levanta
    """
.........KK..
........KrrK.
.......KrrrK.
.......KrrK..
""",
    # em pé no meio
    """
.....KK......
.....KrK.....
.....KrK.....
.....KOK.....
""",
    # caindo para a esquerda
    """
..KK.........
.KrrK........
.KrrrK.......
..KrrK.......
""",
    None,
]
# As pontas das asas segurando o livro por baixo, dos dois lados.
PONTAS_LIVRO = """
Kq...........qK
KmK.........KmK
.KK.........KK.
"""

# O capelo de formatura em três-quartos: tábua, copa e a borla dourada (cinco posições do balanço).
CAPELO = """
........KKK.........
.....KKKgghKKK......
..KKKggghhhhffKKK...
KKdeeggghhffeeeddKK.
.KKKKeeeffeeeddKKKK.
....KKddeeeedKK.....
.....KKddddddKK.....
.......KKKKKK.......
"""
BORLA = [
    ["..KTK", ".KUK.", ".KUK.", "KUUK.", "KSTK.", ".KK.."],
    ["..KTK", "..KUK", "..KUK", "..KUK", ".KSTK", "..KK."],
    ["..KTK", "..KUK", "...KUK", "...KUK", "...KSTK", "....KK."],
    ["..KTK", "..KUK", "..KUK", "..KUK", ".KSTK", "..KK."],
    ["..KTK", ".KUK.", ".KUK.", "KUUK.", "KSTK.", ".KK.."],
]

# A xícara (cerâmica creme, café escuro, alça) e a asa que segura: embaixo no peito e erguida até o bico.
XICARA_BAIXA = """
.KKKKK..
KqKCKrKK
KoqrqrKoK
KnoqrqKK.
KmnooqK..
.KKKKK...
"""
XICARA_ALTA = """
.KKKKK..
KqKCKrKK
KoqrqrKoK
KnoqrqKK.
KmnooqK..
.KKKKK...
"""
ASA_XICARA_BAIXA = """
...KK..
..KqoK.
.KqonK.
KqonmK.
KonmlK.
.KKllK.
...KK..
"""
ASA_XICARA_ALTA = """
..KK.
.KqoK
KonK.
KmlK.
KljK.
.KK..
"""
VAPOR = [
    [(0, 1), (-1, 2), (-2, 1), (-3, 2)],
    [(0, 2), (-1, 1), (-2, 2), (-3, 1), (-4, 2)],
    [(-1, 2), (-2, 1), (-3, 1), (-4, 2)],
    [(0, 1), (-1, 1), (-2, 2), (-3, 2), (-4, 1)],
    [(0, 2), (-1, 2), (-2, 1), (-3, 2)],
]

POEIRA = [
    """
..qq....
.qooq.q.
qonnoqoq
""",
    """
.q....q.
q..qq..q
..q..q..
""",
]

# A telinha das videoaulas (tablet de pé num suporte de madeira), com o play no meio.
TELA = """
.KKKKKKKKKKKK.
KeddddddddddeK
KdYzzzzzzzzYdK
KdzzzrzzzzzzdK
KdzzzrrzzzzzdK
KdzzzrrrzzzzdK
KdzzzrrzzzzzdK
KdzzzrzzzzzzdK
KdYzzzzzzzzYdK
KeddddddddddeK
.KKKKKKKKKKKK.
.....KECK.....
....KECEFK....
..KKEFFFEEKK..
..KKKKKKKKKK..
"""


def corpo_parada() -> np.ndarray:
    return quadro("parada", 0)


def respira(f: np.ndarray, fase: int) -> np.ndarray:
    """A respiração da parada: nas fases 1 e 2 a cabeça e o peito baixam 1 px (as pernas e os pés ficam)."""
    if fase not in (1, 2):
        return f
    g = f.copy()
    topo = g[:24].copy()
    g[:24] = 0
    g[1:25][topo[:24][..., 3] > 0] = topo[:24][topo[:24][..., 3] > 0]
    # a linha 24 (barriga) fica com o que já tinha embaixo; reforça o contorno
    contornar(g)
    return g


def sem_lanterna(f: np.ndarray) -> np.ndarray:
    """Tira a lanterna (e o cordão) do voo: tudo à direita do corpo da linha 17 para baixo."""
    g = f.copy()
    g[17:, 30:] = 0
    contornar(g)
    return g


def olhos_voo_felizes(f: np.ndarray) -> None:
    """No voo, os olhos viram arcos de alegria. O rosto é o maior bloco branco das linhas 7 a 13."""
    rosto = np.zeros((QH, QW), bool)
    for y in range(6, 14):
        for x in range(17, 31):
            if f[y, x, 3] and f[y, x, :3].astype(int).sum() > 600:
                rosto[y, x] = True
    ys, xs = np.where(rosto)
    y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    # apaga o que é escuro por dentro do rosto (olhos) nas linhas dos olhos
    for y in range(y0 + 1, y0 + 4):
        for x in range(x0 + 1, x1):
            if f[y, x, 3] and f[y, x, :3].astype(int).sum() < 330 and rosto[max(0, y - 1):y + 2, x - 1:x + 2].sum() >= 3:
                f[y, x] = cor("r")
    cy = y0 + 2
    ex = [x0 + 3, x1 - 3]
    for x in ex:
        pinta(f, cy, x - 1, "d"); pinta(f, cy - 1, x, "k"); pinta(f, cy - 1, x + 1, "k"); pinta(f, cy, x + 2, "d")


# ---------------------------------------------------------------- as poses

def apontando(k: int) -> np.ndarray:
    f = quadro("acenando", 1)
    # A asa estendida (colunas 31 a 38, linhas 6 a 14) dá dois toques: sobe 1 px para a diagonal nos quadros 1 e 3.
    if k in (1, 3):
        desenho(f, 4, 38, FAISCA_P)
    if k == 2:
        desenho(f, 3, 37, FAISCA_G)
    return f


def comemorando(k: int) -> np.ndarray:
    f = sem_lanterna(quadro("voando", k))
    olhos_voo_felizes(f)
    salto = [0, -1, -2, -1, 0][k]   # a folha do voo já encosta no alto do quadro: o pulo vai até 2 px
    f = desloca(f, salto, 0)
    # faíscas douradas em volta (sem emoji: pixels da lanterna)
    pos = [[(18, 3), (20, 38)], [(14, 1), (6, 37), (24, 36)], [(4, 1), (2, 36), (22, 2), (16, 39)], [(8, 0), (20, 38)], [(12, 2), (4, 39)]]
    for y, x in pos[k]:
        desenho(f, y, x, FAISCA_X if (y + x) % 2 else FAISCA_P)
    return f


def pensando(k: int) -> np.ndarray:
    f = corpo_parada()
    olhos(f, "cima" if k != 3 else "fechado")
    desenho(f, 14, 24, ASA_PENSAR)
    contornar(f)
    # o "?" sobe e desce do lado do capuz; no quadro 0 ainda não apareceu, no 1 aparece pequeno
    if k == 0:
        desenho(f, 4, 33, FAISCA_P)
    else:
        dy = [0, 1, 0, -1, 0][k]
        desenho(f, 1 + dy, 32, INTERROGACAO)
    return f


def consolando(k: int) -> np.ndarray:
    f = corpo_parada()
    olhos(f, "meigo" if k != 2 else "fechado")
    asa = ASA_CONSOLO[0] if k in (0, 4) else ASA_CONSOLO[1]
    desenho(f, 17, 27, asa)
    grande = k in (1, 3)
    dy = [0, -1, -1, -2, 0][k]
    if grande:
        desenho(f, 10 + dy, 33, CORACAO[1])
    else:
        desenho(f, 11 + dy, 34, CORACAO[0])
    return f


def livro(k: int) -> np.ndarray:
    f = corpo_parada()
    olhos(f, "baixo" if k != 3 else "meio")
    desenho(f, 17, 16, LIVRO)
    desenho(f, 23, 15, PONTAS_LIVRO)
    if PAGINA[k]:
        desenho(f, 14, 16, PAGINA[k])
    return f


def capelo(k: int) -> np.ndarray:
    f = desloca(corpo_parada(), 1, 0)
    if k == 3:
        olhos(f, "fechado", dy=1)
    desenho(f, 0, 13, CAPELO)
    for i, linha in enumerate(BORLA[k]):
        desenho(f, 3 + i, 28 if k < 2 or k == 4 else 29, linha)
    return f


def cafe(k: int) -> np.ndarray:
    f = corpo_parada()
    alto = k in (2, 3)
    if alto:
        olhos(f, "fechado")
        desenho(f, 15, 27, ASA_XICARA_ALTA)
        desenho(f, 10, 26, XICARA_ALTA)
        topo_y, topo_x = 9, 27
    else:
        olhos(f, "aberto" if k != 4 else "feliz")
        desenho(f, 16, 26, ASA_XICARA_BAIXA)
        desenho(f, 17, 28, XICARA_BAIXA)
        topo_y, topo_x = 16, 29
    for dy, dx in VAPOR[k]:
        y, x = topo_y + dy, topo_x + dx
        if 0 <= y < QH and f[y, x, 3] == 0:
            desenho(f, y, x, "q", alfa=170 if dy < -2 else 210)
    return f


def voo_curto(k: int) -> np.ndarray:
    f = sem_lanterna(quadro("voando", k))
    f = desloca(f, [0, -1, -2, -1, 0][k], [-3, -1, 0, 1, 3][k])
    if k == 0:
        desenho(f, 27, 9, POEIRA[0])
    if k == 1:
        desenho(f, 27, 8, POEIRA[1])
    if k == 4:
        desenho(f, 27, 29, POEIRA[0])
    return f


def assistindo(k: int) -> np.ndarray:
    f = desloca(corpo_parada(), 0, -6)
    olhos(f, "aberto" if k != 3 else "fechado", dx=-6)
    # A luz azul da tela no lado direito da coruja (o último pixel claro de cada linha, antes do contorno).
    for y in range(5, 28):
        xs = np.where(f[y, :, 3] > 0)[0]
        if xs.size < 3:
            continue
        x = xs.max() - 1
        if f[y, x, :3].astype(int).sum() > 140:
            desenho(f, y, x, "z", alfa=150 if k % 2 == 0 else 120)
    desenho(f, 13, 28, TELA)
    # A imagem da tela muda devagar: o brilho do canto passeia e o play acende um pouco no meio.
    brilho = [(15, 31), (15, 32), (16, 31), (15, 32), (15, 31)][k]
    pinta(f, *brilho, "q")
    if k == 2:
        desenho(f, 16, 33, "q\nqq\nqqq\nqq\nq")
    return f


def piscando(k: int) -> np.ndarray:
    f = corpo_parada()
    olhos(f, ["aberto", "aberto", "meio", "fechado", "aberto"][k])
    return respira(f, [0, 0, 1, 1, 0][k])


# ---------------------------------------------------------------- poses dos vídeos (01/12/2026)
# Para a seção de vídeos, que sorteia a coruja a cada visita: pipoca, fones, anotando e claquete.

# O balde de pipoca listrado (creme e ferrugem), com as pipocas transbordando em cima.
BALDE = """
..KK.KK...
.KrrKrrKK.
KrqrUrqrrK
KrUqrrUqUK
KKKKKKKKKK
KrcrcrcrcK
KrcrcrcrcK
.KcrcrcrK.
.KcrcrcrK.
..KKKKKK..
"""
PIPOCA_VOANDO = [None, """
.KK.
KrrK
.KK.
""", """
.KK.
KrUK
KrrK
.KK.
""", """
.KK.
KrrK
.KK.
""", None]

# Os fones de ouvido: o arco sobre o capuz e as conchas ao lado do rosto, com a almofada dourada.
ARCO_FONES = """
.....KKKKKKKKK.....
...KKjjmmmmmjjKK...
..KjmKKKKKKKKKmjK..
.KjKK.........KKjK.
.KjK...........KjK.
"""
CONCHA = """
.KK.
KjjK
KmUK
KmUK
KjjK
.KK.
"""
NOTA = ["""
..KK..
..KUK.
..KUUK
..KUK.
.KKUK.
KUUUK.
KUUK..
.KK...
""", """
.KKKKK
.KUUUK
.KUKUK
.KUKUK
KKUKUK
KUUKUK
KKKUUK
...KK.
"""]

# O caderninho de anotações (capa de couro, folha creme com linhas) e o lápis na ponta da asa.
CADERNO = """
.KKKKKKKK.
KDrrrrrrrK
KDrooooorK
KDrrrrrrrK
KDrooooorK
KDrrrrrrrK
KDrooorrrK
KDrrrrrrrK
.KKKKKKKK.
"""
LAPIS = """
....KK
...KUK
..KTUK
.KSTK.
KMKK..
KK....
"""

# A claquete: a régua listrada de cima abre e bate na base escura com as listras.
CLAQUETE_BASE = """
KKKKKKKKKKK
KrrKrrKrrKK
KKKKKKKKKKK
KedddddddeK
KdrrrdrrrdK
KdddddddddK
KdrrdrrrrdK
KedddddddeK
.KKKKKKKKK.
"""
REGUA_FECHADA = """
KKKKKKKKKKK
KrKKrrKKrrK
KKKKKKKKKKK
"""
REGUA_ABERTA = """
.........KK
.......KKrK
.....KKrKKK
...KKrKKrK.
.KKrrKKK...
KKKKK......
"""


def pipoca(k: int) -> np.ndarray:
    f = corpo_parada()
    # a pipoca estoura do balde (1 a 3) e ela fecha os olhos de gosto quando cai na boca
    olhos(f, ["aberto", "cima", "cima", "fechado", "feliz"][k])
    desenho(f, 17, 26, BALDE)
    desenho(f, 17, 24, ASA_XICARA_BAIXA)
    if PIPOCA_VOANDO[k]:
        desenho(f, [0, 13, 9, 12, 0][k], [0, 33, 31, 27, 0][k], PIPOCA_VOANDO[k])
    return f


def fones(k: int) -> np.ndarray:
    balanco = [0, 1, 0, 1, 0][k]
    f = desloca(corpo_parada(), balanco, 0)
    olhos(f, "fechado" if k in (1, 2, 3) else "aberto", dy=balanco)
    desenho(f, 2 + balanco, 13, ARCO_FONES)
    desenho(f, 7 + balanco, 13, CONCHA)
    desenho(f, 7 + balanco, 28, CONCHA)
    # as notinhas douradas sobem do lado da concha
    if k:
        desenho(f, 4 - k, 34 + (k % 2), NOTA[k % 2])
    if k >= 2:
        desenho(f, 14 - k, 5, NOTA[(k + 1) % 2])
    return f


def anotando(k: int) -> np.ndarray:
    f = corpo_parada()
    olhos(f, "baixo" if k != 3 else "meio")
    desenho(f, 17, 26, CADERNO)
    # o lápis anda pela linha e desce para a próxima
    px, py = [(29, 15), (31, 15), (33, 15), (29, 17), (31, 17)][k]
    desenho(f, py, px, LAPIS)
    # o rabisco que vai ficando na folha
    feito = [[], [(20, 29)], [(20, 29), (20, 30), (20, 31)], [(20, 29), (20, 30), (20, 31), (20, 32)], [(20, 29), (20, 30), (20, 31), (20, 32), (22, 29)]][k]
    for y, x in feito:
        pinta(f, y, x, "X")
    return f


def claquete(k: int) -> np.ndarray:
    f = corpo_parada()
    olhos(f, ["aberto", "aberto", "fechado", "feliz", "aberto"][k])
    desenho(f, 17, 24, ASA_XICARA_BAIXA)
    desenho(f, 16, 28, CLAQUETE_BASE)
    if k == 2:
        desenho(f, 13, 28, REGUA_FECHADA)
        desenho(f, 9, 37, FAISCA_G)
    else:
        desenho(f, 10 if k in (0, 4) else 11, 28, REGUA_ABERTA)
    if k == 3:
        desenho(f, 11, 39, FAISCA_P)
    return f


LETRA_Z = ["""
KKKKKK
KUUUUK
KKKUKK
.KUKK.
KKUKKK
KUUUUK
KKKKKK
""", """
KKKKK
KUUUK
KKUKK
KUKKK
KUUUK
KKKKK
"""]


def cochilando(k: int) -> np.ndarray:
    pende = [0, 0, 1, 1, 0][k]
    f = desloca(corpo_parada(), pende, 0)
    olhos(f, "fechado", dy=pende)
    desenho(f, 2 + pende, 13, ARCO_FONES)
    desenho(f, 7 + pende, 13, CONCHA)
    desenho(f, 7 + pende, 28, CONCHA)
    # os "z" sobem do lado do capuz, um grande e um pequeno, em alturas que mudam a cada quadro
    desenho(f, [9, 7, 5, 3, 1][k], 34, LETRA_Z[1] if k % 2 else LETRA_Z[0])
    if k >= 2:
        desenho(f, [0, 0, 12, 10, 8][k], 39, LETRA_Z[1])
    return f


# ---------------------------------------------------------------- poses dos vídeos de aula (09/12/2026)
# Alarme, lupa, relógio, radiografia, martelinho e carimbo: as situações que os vídeos de aula mais pedem.

def objetos(f: np.ndarray, base: np.ndarray) -> np.ndarray:
    """Marca com alfa 254 (invisível na tela) os pixels que a pose desenhou por cima da coruja: o modo Natal
    (scripts/natal/coruja_cachecol.py) pula esses pixels, para o latão, o ouro e a madeira dos objetos que ficam na
    frente do peito não virarem cachecol vermelho."""
    novo = (f != base).any(-1) & (f[..., 3] == 255)
    f[novo, 3] = 254
    return f


def luz_em(f: np.ndarray, mascara: np.ndarray, letra: str, alfa: int) -> None:
    """Tinge de leve (mistura `alfa`/255 da cor `letra`) os pixels pintados da máscara: a luz de um objeto no corpo."""
    a = alfa / 255
    sel = mascara & (f[..., 3] > 0) & (f[..., :3].astype(int).sum(-1) > 120)
    f[sel, :3] = np.round(f[sel, :3] * (1 - a) + rgb(letra) * a).astype(np.uint8)


def tufo(f: np.ndarray, y: int, x: int, dy: int, dx: int) -> None:
    """Uma pena eriçada: a partir do contorno (y, x), uma ponta de 2 px para fora na direção (dy, dx), com a cor de
    dentro e o contorno preto em volta."""
    dentro = f[y - dy, x - dx].copy()
    if dentro[3] == 0 or dentro[:3].astype(int).sum() < 60:
        dentro = cor("g")
    f[y, x] = dentro
    f[y + dy, x + dx] = dentro
    for yy, xx in ((y + 2 * dy, x + 2 * dx), (y + dy + dx, x + dx + dy), (y + dy - dx, x + dx - dy)):
        if 0 <= yy < QH and 0 <= xx < QW and f[yy, xx, 3] == 0:
            f[yy, xx] = cor("K")


EXCLAMA = ["""
.KK.
K76K
K65K
.KK.
....
.KK.
K54K
.KK.
""", """
.KK.
K76K
K76K
K65K
K65K
K54K
.KK.
....
.KK.
K64K
K43K
.KK.
"""]


def aro(f: np.ndarray, cy: float, cx: float, r_dentro: float, r_aro: float, r_fora: float, tons: str) -> np.ndarray:
    """Pinta um aro de metal (de r_dentro a r_aro, com a luz de cima e da esquerda nos `tons`, do claro ao escuro) e o
    contorno preto até r_fora. Devolve a máscara de dentro do aro (o vidro, o mostrador)."""
    Y, X = np.mgrid[0:QH, 0:QW]
    d = np.hypot(Y - cy, X - cx)
    ang = np.arctan2(Y - cy, X - cx)
    luzv = -np.sin(ang) * 0.55 - np.cos(ang) * 0.85
    faixas = np.digitize(luzv, [0.75, 0.1, -0.5][::-1])  # 0 escuro ... 3 claro
    for y in range(QH):
        for x in range(QW):
            if r_dentro < d[y, x] <= r_aro:
                f[y, x] = cor(tons[3 - faixas[y, x]])
            elif r_aro < d[y, x] <= r_fora:
                f[y, x] = cor("K")
    return d <= r_dentro


def alarme(k: int) -> np.ndarray:
    f = quadro("acenando", 0)
    # olhos arregalados: a pupila pequena no meio de um aro cinza (no lugar dos olhos fechados de alegria)
    for y, x in ((10, 20), (10, 21), (10, 25), (10, 26)):
        pinta(f, y, x, "r")
    for cy, cx in ((10, 20), (10, 25)):
        for yy, xx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            pinta(f, yy, xx, "n")
        pinta(f, cy, cx, "K")
    # o bico abre num susto
    pinta(f, 13, 23, "K"); pinta(f, 13, 24, "k")
    # as penas do alto do capuz se arrepiam (três tufos; no pico do susto, mais um atrás)
    tufos = [(3, 18, -1, 0), (3, 20, -1, 0), (3, 22, -1, 0)]
    if k in (1, 3):
        tufos += [(4, 16, -1, -1)]
    for t in tufos:
        tufo(f, *t)
    dy, dx = [0, -1, 0, 0, 0][k], [0, 0, -1, 1, 0][k]
    f = desloca(f, dy, dx)
    # o "!" vermelho pisca: aparece pequeno, acende, apaga, acende de novo, e no fim só o rastro pequeno
    if k in (0, 4):
        desenho(f, 3, 6, EXCLAMA[0])
    elif k in (1, 3):
        desenho(f, 0, 5, EXCLAMA[1])
    return objetos(f, desloca(quadro("acenando", 0), dy, dx))


def olho_grande(f: np.ndarray, cy: float, cx: float, py: float, px: float, fechado: bool = False) -> None:
    """O olho visto pela lente: íris amarela de raio 3 (clara em cima à esquerda, ferrugem embaixo à direita), a
    pupila deslocada (py, px) com o brilho branco, o aro escuro em volta. Fechado: a pálpebra cinza com a linha."""
    for y in range(QH):
        for x in range(QW):
            d = np.hypot(y - cy, x - cx)
            if d <= 3.1:
                if fechado:
                    f[y, x] = cor("q" if y < cy + 0.5 else "o")
                    if abs(y - (cy + 0.5)) < 0.6:
                        f[y, x] = cor("K")
                    continue
                t = (y - cy) * 0.7 + (x - cx) * 0.5
                f[y, x] = cor("V" if t < -1.6 else "U" if t < 0 else "T" if t < 1.3 else "S")
                if np.hypot(y - cy - py, x - cx - px) <= 1.6:
                    f[y, x] = cor("K")
            elif d <= 3.8:
                f[y, x] = cor("K" if d > 3.45 or y > cy else "k")
    if not fechado:
        pinta(f, int(round(cy + py - 0.6)), int(round(cx + px - 0.6)), "r")


def lupa(k: int) -> np.ndarray:
    f = corpo_parada()
    # o olho que fica de fora aperta (o de dentro da lente é o que investiga)
    for y, x in ((10, 22), (10, 23), (11, 22), (11, 23)):
        pinta(f, y, x, "r")
    pinta(f, 11, 21, "q"); pinta(f, 11, 22, "k"); pinta(f, 11, 23, "k"); pinta(f, 10, 23, "o")
    base = f.copy()
    # a lupa varre devagar (um passeio de 1 px em volta do olho)
    oy, ox = [(0, 0), (0, -1), (1, -1), (1, 0), (0, 1)][k]
    cy, cx = 10 + oy, 30 + ox
    # o cabo de madeira com o colar de latão, em diagonal da lente até a ponta da asa
    cabo = """
..KK.
.KTSK
.KSRK
KFEK.
KEDK.
KDCK.
KKK..
"""
    desenho(f, cy + 5, cx - 6, cabo)
    desenho(f, cy + 9, cx - 8, ASA_XICARA_ALTA)
    # a lente: o branco do rosto visto de perto, com um véu azul-claro de vidro (mais escuro embaixo à direita),
    # o aro de latão e um filete escuro por dentro do aro
    vidro = aro(f, cy, cx, 4.6, 5.7, 6.6, "TSRP")
    for y, x in zip(*np.where(vidro)):
        d = np.hypot(y - cy, x - cx)
        canto = (y - cy) + (x - cx)
        f[y, x] = cor("k" if d > 4.0 else "o" if canto > 3.5 else "q" if canto > 1 else "r")
        f[y, x, :3] = np.round(f[y, x, :3] * 0.82 + rgb("z") * 0.18).astype(np.uint8)
    # o olho enorme pela lente: a pupila corre de um lado para o outro e pisca no quadro 3
    py, px = [(0, 0.4), (0, -0.8), (0.4, -0.8), (0, 0), (0, 0.9)][k]
    olho_grande(f, cy + 0.2, cx - 0.3, py, px, fechado=(k == 3))
    # o brilho do vidro, em arco em cima à esquerda
    desenho(f, cy - 4, cx - 2, "rq", alfa=210)
    desenho(f, cy - 3, cx - 4, "q\nq", alfa=190)
    return objetos(f, corpo_parada())


def relogio(k: int) -> np.ndarray:
    f = corpo_parada()
    olhos(f, "baixo" if k != 3 else "meio")
    cy, cx = 21, 32
    desenho(f, 17, 25, ASA_XICARA_BAIXA)
    mostrador = aro(f, cy, cx, 3.6, 4.6, 5.5, "WUTS")
    for y, x in zip(*np.where(mostrador)):
        f[y, x] = cor("r" if (y - cy) + (x - cx) < 2 else "O")
    # as marcas das horas
    for y, x in ((cy - 3, cx), (cy + 3, cx), (cy, cx - 3), (cy, cx + 3)):
        pinta(f, y, x, "H")
    # a tampa aberta à direita (vista de lado: um disco estreito, o ouro de dentro gravado)
    desenho(f, cy - 5, cx + 6, """
.KK.
KWUK
KUTK
KTUK
KTSK
KUTK
KTSK
KSRK
KRSK
.KK.
""")
    # a coroa e a argola em cima
    desenho(f, cy - 8, cx - 1, ".K.\nKTK\nKUK\n.K.")
    # ponteiros: o das horas parado (no 10), o dos minutos anda
    pinta(f, cy - 1, cx - 1, "k")
    pinta(f, cy - 2, cx - 1, "k")
    dy, dx = [(-1, 0), (-1, 1), (0, 1), (1, 1), (1, 0)][k]
    for i in (1, 2, 3):
        if dy and dx and i == 3:
            break
        pinta(f, cy + i * dy, cx + i * dx, "K")
    pinta(f, cy, cx, "A")
    # a corrente pende de baixo da caixa e balança como um pêndulo, com o berloque de ouro na ponta
    balanco = [0, 1, 1, 0, -1][k]
    for i in range(2):
        y = cy + 6 + i
        x = cx - 1 + int(round(balanco * (i + 1) / 2))
        pinta(f, y, x, "U" if i % 2 == 0 else "R")
        pinta(f, y, x - 1, "K"); pinta(f, y, x + 1, "K")
    desenho(f, cy + 8, cx - 2 + balanco, ".K.\nKTK\n.K.")
    objetos(f, corpo_parada())
    # o mostrador inteiro é objeto (um pixel que por acaso repete a cor de baixo também não vira cachecol)
    Y, X = np.mgrid[0:QH, 0:QW]
    f[(np.hypot(Y - cy, X - cx) <= 5.5) & (f[..., 3] == 255), 3] = 254
    return f


FILME = """
KKKKKKKKKKK
KlYllllYlrK
KXXYqoqYXXK
KXXYqoqYXXK
KXXYqoqYXXK
KXYqqoqqYXK
KYqrrqrrqYK
KYrrqXqrqYK
KXYXXXXXYXK
KYqrrrrrqYK
KXYqqoqYYqK
KXXYqoqYXqK
KXXYKoqYXqK
KXXYqKqYXqK
KXXYqoqYXYK
KlllllllllK
KKKKKKKKKKK
"""


def radiografia(k: int) -> np.ndarray:
    # a coruja de asa erguida, 4 px para a esquerda para a chapa caber à direita
    f = desloca(quadro("acenando", 0), 0, -4)
    # olhos abertos olhando para cima e para a direita (para a chapa); no quadro 3 ela aperta os olhos
    for y, x in ((10, 16), (10, 17), (10, 21), (10, 22)):
        pinta(f, y, x, "r")
    if k == 3:
        for y, x in ((10, 16), (10, 17), (10, 21), (10, 22)):
            pinta(f, y, x, "k")
    else:
        for y, x, l in ((9, 16, "U"), (9, 17, "K"), (10, 16, "o"), (10, 17, "d"), (9, 21, "S"), (9, 22, "K"), (10, 21, "o"), (10, 22, "d")):
            pinta(f, y, x, l)
    sobe = [0, -1, -1, 0, 0][k]
    asa = f.copy()
    filme = np.zeros_like(f)
    desenho(filme, 0, 0, FILME)
    # o osso branco também sai azulado, como na chapa de verdade
    claro = (filme[..., 3] > 0) & (filme[..., :3].astype(int).sum(-1) > 560)
    filme[claro, :3] = np.round(filme[claro, :3] * 0.6 + rgb("z") * 0.4).astype(np.uint8)
    # a luz que atravessa: uma faixa clara em diagonal passa pela chapa
    for y in range(1, 16):
        for x in range(1, 10):
            if (x + y) in (2 + 4 * k, 3 + 4 * k) and filme[y, x, 3] and filme[y, x, :3].astype(int).sum() > 60:
                filme[y, x, :3] = np.round(filme[y, x, :3] * 0.7 + rgb("z") * 0.3).astype(np.uint8)
    y0, x0 = sobe, 33
    for y in range(17):
        for x in range(11):
            if filme[y, x, 3] and 0 <= y0 + y < QH and x0 + x < QW:
                f[y0 + y, x0 + x] = filme[y, x]
    # a asa fica na frente da borda esquerda da chapa: as penas da ponta seguram
    m = (asa[..., 3] > 0) & (np.arange(QW)[None, :] >= 30) & (np.arange(QH)[:, None] <= 7)
    f[m] = asa[m]
    objetos(f, desloca(quadro("acenando", 0), 0, -4))
    # a luz azul que passa pela chapa pega no rosto e no peito, do lado virado para ela
    luz = np.zeros((QH, QW), bool)
    for y in range(5, 22):
        xs = np.where(f[y, :30, 3] > 0)[0]
        if xs.size:
            luz[y, max(xs.min(), xs.max() - 4):xs.max()] = True
    luz[7:14, 20:25] = True
    luz_em(f, luz, "z", [45, 60, 70, 60, 45][k])
    return f


MARTELO = """
.KKKKK..
K76655KK
K6554433K
K543322K.
.KKKKKKK.
...KoK...
...KoK...
...KnK...
...KnK...
...KmK...
...KKK...
"""


def gira(arte: str, vezes: int) -> str:
    linhas = arte.strip("\n").split("\n")
    w = max(len(l) for l in linhas)
    m = np.array([list(l.ljust(w, ".")) for l in linhas])
    m = np.rot90(m, -vezes)
    return "\n".join("".join(r) for r in m)


def martelinho(k: int) -> np.ndarray:
    f = corpo_parada()
    olhos(f, ["baixo", "baixo", "fechado", "feliz", "aberto"][k])
    # o pé direito chuta no reflexo (quadro 3)
    if k == 3:
        regiao(f, 26, 29, 23, 28, -1, 2)
        contornar(f)
    if k in (0, 4):
        desenho(f, 4 if k == 0 else 5, 29, MARTELO)
        desenho(f, 15, 27, ASA_XICARA_ALTA)
    elif k in (1, 3):
        desenho(f, 13, 31, gira(MARTELO, 1))
        desenho(f, 16, 26, ASA_XICARA_BAIXA)
    else:
        desenho(f, 18, 29, gira(MARTELO, 2))
        desenho(f, 16, 26, ASA_XICARA_BAIXA)
        desenho(f, 26, 36, FAISCA_G)
    return objetos(f, corpo_parada())


# O carimbo: pegador de madeira torneado, o colar de latão, o bloco de madeira e a almofada com tinta dourada.
CARIMBO = """
...KK...
..KMJK..
.KMJIHK.
.KJIHGK.
..KIGK..
..KHEK..
.KKKKKK.
KTUUTSRK
KHIHGECK
KKKKKKKK
.KRSSRK.
..KKKK..
"""
PAPEL = """
......KKKKKKK
...KKKrrrrrqK
.KKrrrrrrrqqK
KrrrrrrrrqqoK
KqqqqqqqqqonK
KKKKKKKKKKKKK
"""
MARCA = """
.STTS.
TU..TS
.SSTS.
"""


def carimbo(k: int) -> np.ndarray:
    f = corpo_parada()
    olhos(f, ["baixo", "baixo", "fechado", "feliz", "baixo"][k])
    desenho(f, 24, 30, PAPEL)
    if k != 2:
        desenho(f, 26, 33, MARCA)
        if k == 3:
            desenho(f, 22, 38, FAISCA_P)
            desenho(f, 25, 31, "U", alfa=200)
    # sobe alto, desce, bate (a almofada encosta no papel), levanta, fica no alto
    topo = [10, 12, 15, 11, 9][k]
    desenho(f, topo, 31, CARIMBO)
    desenho(f, topo + 1, 30, ASA_XICARA_ALTA)
    contornar(f)
    if k == 2:
        # o baque: risquinhos de pó dos dois lados
        desenho(f, 25, 29, "q.\n.q")
        desenho(f, 25, 40, ".q\nq.")
        desenho(f, 22, 30, "U")
        desenho(f, 22, 40, "U")
    return objetos(f, corpo_parada())


# ---------------------------------------------------------------- a escada (09/12/2026, vídeos de aula)
# Uma escada de carvalho vista de lado, subindo para a direita: cada degrau é um bloco com a tábua do piso (a quina
# de cima clara, o topo gasto no meio e dois pregos), o espelho (a tábua de pé, com a quina da esquerda acesa pela luz)
# e o banzo por baixo (a tábua lateral, com o veio na diagonal da escada e mais escura embaixo). A câmera segue a
# coruja: quem anda é a escada, que desce para a esquerda um degrau inteiro a cada volta, e o laço fecha sem emenda.
# Todas as cores são da folha do Tales (os marrons do xale e da capa).
PASSO, ALTURA, X_ESCADA, Y_PISO = 11, 4, 17, 29
FUNDO_BANZO = 8          # o banzo desce 8 px abaixo da linha dos bicos dos degraus; embaixo dele, o vão da escada


def escada(ox: int, oy: int, sombra: tuple[float, float] | None = None) -> np.ndarray:
    """Os degraus numa camada à parte (deslocados de ox para a esquerda e oy para baixo). `sombra` = (centro x,
    meia largura) da sombra da coruja no piso de baixo dela."""
    f = np.zeros((QH, QW, 4), np.uint8)
    topo_col = np.zeros(QW, int)
    for x in range(QW):
        i = (x - X_ESCADA + ox) // PASSO
        u = (x - X_ESCADA + ox) % PASSO                  # coluna dentro do degrau (0 = o espelho, à esquerda)
        topo = Y_PISO - i * ALTURA + oy
        topo_col[x] = topo
        # a borda de baixo do banzo, reta, paralela à escada
        fundo_banzo = Y_PISO + oy - (x - X_ESCADA + ox) * ALTURA / PASSO + FUNDO_BANZO + ALTURA
        if u == PASSO - 1 and x + 2 < QW:                 # o bico do degrau de cima passa 1 px por cima do espelho
            t2 = topo - ALTURA
            for y, l in ((t2, "S"), (t2 + 1, "Q")):
                if 0 <= y < QH:
                    f[y, x] = cor(l)
        for y in range(max(0, topo), QH):
            v = y - topo                                  # linha dentro do degrau (0 = o topo do piso)
            diag = (y - oy) * PASSO + (x + ox) * ALTURA   # o veio do banzo, paralelo à escada
            falta = fundo_banzo - y                       # quanto falta para a borda de baixo do banzo
            if falta < 0:
                break
            if u == PASSO - 1 and v == ALTURA + 2:
                letra = "A"                               # a sombra debaixo do bico do degrau de cima
            elif v == 0:
                gasto = 3 <= u <= PASSO - 3
                letra = "S" if (u <= 1 or (gasto and (x + ox) % 3 != 0)) else "R"
            elif v == 1:
                letra = "R" if u == 0 else ("T" if u in (2, PASSO - 2) else "Q")   # a quina e dois pregos de latão
            elif v == 2:
                letra = "D" if u else "F"                 # a sombra debaixo da tábua do piso
            elif falta < 1:
                letra = "K"                               # a borda de baixo do banzo
            elif falta < 2:
                letra = "C"
            elif u == 0 and v < 3 + ALTURA:
                letra = "P"                               # a quina do espelho, acesa pela luz da esquerda
            elif u == 1 and v < 3 + ALTURA:
                letra = "F"
            elif u == 2 and v < 3 + ALTURA:
                letra = "C"                               # a fresta entre o espelho e o banzo
            else:
                veio = (diag // 7) % 4
                letra = ["F", "E", "F", "D"][veio] if falta > 3 else ["E", "D", "E", "C"][veio]
                if (x * 7 + y * 13 + ox * 7) % 23 == 0:
                    letra = "C"                           # um nó aqui e ali
            f[y, x] = cor(letra)
    # o contorno preto: em cima do piso e à esquerda de cada espelho (o vazio que encosta na escada)
    a = f[..., 3] > 0
    for y in range(QH):
        for x in range(QW):
            if a[y, x]:
                continue
            if (y + 1 < QH and a[y + 1, x]) or (x + 1 < QW and a[y, x + 1]) or (y > 0 and a[y - 1, x]):
                f[y, x] = cor("K")
    if sombra is not None:
        cx, meia = sombra
        for x in range(int(round(cx - meia)), int(round(cx + meia)) + 1):
            if 0 <= x < QW and 0 <= topo_col[x] < QH:
                f[topo_col[x], x] = cor("Q" if abs(x - cx) < meia - 1 else "R")
    return f


def por_cima(fundo: np.ndarray, frente: np.ndarray) -> np.ndarray:
    g = fundo.copy()
    m = frente[..., 3] > 0
    g[m] = frente[m]
    return g


def pe(f: np.ndarray, x0: int, x1: int, dy: int) -> None:
    """Leva um pé (colunas x0..x1 das duas linhas de baixo da coruja parada, já no lugar dela) dy px para baixo
    (dy > 0: a perna estica, cinza-escura com o contorno) ou para cima (dy < 0: o pé sobe por cima da barriga)."""
    if dy == 0:
        return
    linhas = [r for r in range(QH) if f[r, x0:x1 + 1, 3].any()]
    y1 = max(linhas)
    y0 = y1 - 1
    pedaco = f[y0:y1 + 1, x0:x1 + 1].copy()
    f[y0:y1 + 1, x0:x1 + 1][pedaco[..., 3] > 0] = 0
    for yy in range(2):
        for xx in range(x1 - x0 + 1):
            if pedaco[yy, xx, 3]:
                y = y0 + yy + dy
                if 0 <= y < QH:
                    f[y, x0 + xx] = pedaco[yy, xx]
    if dy > 0:                                         # a canela que aparece: dois pixels cinza com contorno
        meio = (x0 + x1) // 2
        for y in range(y0, y0 + dy):
            if 0 <= y < QH:
                f[y, meio - 1] = cor("K"); f[y, meio] = cor("e"); f[y, meio + 1] = cor("K")


POEIRA_PE = ["""
.q..
qoq.
.nqo
""", """
q...q
.....
.q.q.
"""]


def degrau(k: int) -> np.ndarray:
    """Pulinho de um degrau a outro: agacha (0), sai do chão (1), no alto com as asas abertas (2), desce já em cima do
    degrau seguinte (3) e assenta (4). A escada desce um degrau inteiro no pulo; no quadro 4 ela já está igual à do 0."""
    ox = [0, 3, 7, 11, 0][k]
    oy = [0, 1, 2, 3, 0][k]
    sobe = [0, -2, -4, -2, 0][k]            # a altura dos pés acima do piso
    if k == 2:
        corpo = desloca(sem_lanterna(quadro("voando", 1)), -3, 0)
        olhos_voo_felizes(corpo)
    else:
        corpo = corpo_parada()
        olhos(corpo, ["baixo", "cima", "", "aberto", "baixo"][k] or "aberto")
        if k in (0, 4):
            corpo = respira(corpo, 1)       # agachada: a cabeça e o peito baixam 1 px, os pés ficam
        corpo = desloca(corpo, -1 + sobe, 0)
    meia = [7, 5, 3, 5, 7][k]
    f = escada(ox, oy, sombra=(23.0, meia))
    f = por_cima(f, corpo)
    if k == 1:
        desenho(f, 26, 13, POEIRA_PE[0])
    if k == 4:
        desenho(f, 26, 13, POEIRA_PE[1])
        desenho(f, 26, 27, POEIRA_PE[1])
    contornar(f)
    return objetos(f, corpo)


# O corrimão de nogueira encerada (redondo: filete de brilho em cima, a barriga escura embaixo) e os balaústres
# torneados, dois por degrau, com a bolinha no meio. A asa direita da coruja vai por cima, com a ponta agarrada.
ASA_CORRIMAO = """
........KKK.
......KKqqoK
....KKqqoonK
...KqqoonmmK
..KqoonmmjK.
.KqonmmjiK..
KqonmmjiKK..
KonmjiKK....
KmjiKK......
.KKK........
"""
# as pontas das penas que dobram por cima do corrimão, na frente dele
PONTAS_CORRIMAO = """
KmK.K
.KmKmK
..K.K.
"""

def corrimao(k: int) -> np.ndarray:
    """Subindo devagar com a asa no corrimão: a escada anda um degrau inteiro nos cinco quadros; o pé direito sobe
    primeiro, o esquerdo vai depois, e o corpo só balança 1 px."""
    passo = PASSO / NQ
    oxf = k * passo
    ox = int(round(oxf))
    oy = int(round(k * ALTURA / NQ))
    f = escada(ox, oy, sombra=(23.0, 7))
    # o corrimão: a linha dos bicos dos degraus, 10 px acima; a mesma em todos os quadros (anda sobre si mesmo)
    def linha(x):
        return Y_PISO - (x - X_ESCADA) * ALTURA / PASSO - 7.5
    # os balaústres (andam com a escada): dois por degrau, a quina da esquerda acesa, sombra à direita
    for i in range(-3, 6):
        for u in (3, 8):
            x = X_ESCADA + i * PASSO + u - ox
            if not 0 <= x < QW:
                continue
            piso = Y_PISO - i * ALTURA + oy
            y_top = int(round(linha(x))) + 2
            for y in range(y_top, min(piso, QH)):
                anel = (y - y_top) in (1, (piso - y_top) - 2)       # os dois anéis torneados
                f[y, x] = cor("S" if anel else "R")
                if x + 1 < QW:
                    f[y, x + 1] = cor("F" if anel else "D")
                if x + 2 < QW and f[y, x + 2, 3] == 0:
                    f[y, x + 2] = cor("K")
                if x - 1 >= 0 and f[y, x - 1, 3] == 0:
                    f[y, x - 1] = cor("K")
    # o corrimão em si (3 linhas e o contorno), com o reflexo que corre quando a escada anda
    for x in range(QW):
        c = linha(x)
        y0 = int(np.floor(c)) - 1
        for dy, l in enumerate(["K", "S", "Q", "D", "B", "K"]):
            y = y0 + dy - 1
            if 0 <= y < QH:
                letra = l
                if l == "S" and (x + ox) % 7 in (0, 1):
                    letra = "W"
                if l == "Q" and (x + ox) % 5 == 0:
                    letra = "P"
                f[y, x] = cor(letra)
    # cada pé no piso do degrau que fica embaixo dele (o direito chega primeiro no degrau de cima); o corpo fica na
    # média dos dois, e cada pé sobe ou desce até o seu piso (a perna estica no máximo 2 px)
    pisos = []
    for x0, x1 in ((17, 21), (23, 27)):
        i = int(((x0 + x1) / 2 + 0.5 - X_ESCADA + ox) // PASSO)
        pisos.append(Y_PISO - i * ALTURA + oy)
    meio = int(round(sum(pisos) / 2))
    corpo = desloca(corpo_parada(), meio - Y_PISO, 0)
    olhos(corpo, ["aberto", "cima", "aberto", "meio", "aberto"][k], dy=meio - Y_PISO)
    base = corpo.copy()
    for (x0, x1), piso in zip(((17, 21), (23, 27)), pisos):
        pe(corpo, x0, x1, piso - meio)
    f = por_cima(f, corpo)
    # a asa direita, erguida até o corrimão, e a ponta agarrada por cima dele
    cx = 37
    topo_corrimao = int(np.floor(linha(cx))) - 1
    desenho(f, topo_corrimao - 3, cx - 10, ASA_CORRIMAO)
    desenho(f, topo_corrimao + 1, cx - 3, PONTAS_CORRIMAO)
    contornar(f)
    return objetos(f, base)


# ---------------------------------------------------------------- a juíza e o transferidor (10/12/2026, vídeo 40)
# Os objetos que giram (o martelo de juiz e o transferidor) são rasterizados por função, pixel a pixel, com as letras
# da paleta: cada pixel sabe se é cabo, cabeça, cinta de latão, régua ou marca, e de que lado está da luz.

def letras(f: np.ndarray, campo: dict[tuple[int, int], str], contorno: bool = True) -> None:
    """Carimba um objeto rasterizado ({(y, x): letra}) e, se `contorno`, o contorno preto em volta dele."""
    for (y, x), l in campo.items():
        pinta(f, y, x, l)
    if contorno:
        for (y, x) in campo:
            for yy, xx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if (yy, xx) not in campo and 0 <= yy < QH and 0 <= xx < QW:
                    pinta(f, yy, xx, "K")


def martelo_juiz(hx: float, hy: float, ang: float) -> dict[tuple[int, int], str]:
    """O martelo de juiz na mão (hx, hy), apontando para `ang` graus (0 = para a direita, -90 = para cima): o cabo
    torneado com o botão na ponta e a cabeça de nogueira atravessada, com duas cintas de latão."""
    a = np.radians(ang)
    dx, dy = np.cos(a), np.sin(a)
    campo = {}
    for y in range(QH):
        for x in range(QW):
            px, py = x + 0.5 - hx, y + 0.5 - hy
            u = px * dx + py * dy            # ao longo do cabo
            v = -px * dy + py * dx           # ao longo da cabeça
            luz = -(dx * -0.6 + dy * -0.8)   # de que lado do eixo da cabeça a luz bate
            if abs(u - 6.0) <= 1.55 and abs(v) <= 3.55:
                t = (u - 6.0) * luz
                if abs(v) > 2.9:
                    l = "E" if t > 0 else "C"                    # as pontas (faces de bater)
                elif 1.4 <= abs(v) <= 2.2:
                    l = "U" if t > 0.6 else "T" if t > -0.4 else "S"   # as cintas de latão
                else:
                    l = "Q" if t > 0.6 else "F" if t > -0.4 else "D"
                campo[(y, x)] = l
            elif -1.6 <= u < 4.6 and abs(v) <= 0.72:
                l = "P" if v * (dy * 0.6 - dx * 0.8) < 0 else "F"
                if u < -0.6:
                    l = "Q"                                       # o botão da ponta
                campo[(y, x)] = l
    return campo


BLOCO_JUIZ = """
..KKKKKKK..
.KQRRRRQPK.
KPQRSSRQPFK
KFPQQQQPFDK
KSTTTTTSRCK
KDFFFFDDCBK
.KKKKKKKKK.
"""

# A toga escura: cada pixel do corpo (abaixo do rosto) vira o cinza-escuro da folha com a mesma luminância, então as
# dobras e a luz do corpo continuam lá.
TOGA = ["k", "d", "e", "f", "g", "h"]


def toga(f: np.ndarray, mascara: np.ndarray) -> None:
    sel = mascara & (f[..., 3] > 0) & (f[..., :3].astype(int).sum(-1) > 40)
    lum = f[..., :3].astype(float) @ np.array([0.299, 0.587, 0.114])
    idx = np.clip(((lum - 35) / 150 * (len(TOGA) - 1)).round(), 0, len(TOGA) - 1).astype(int)
    for y, x in zip(*np.where(sel)):
        f[y, x] = cor(TOGA[idx[y, x]])


# As duas tiras brancas do colarinho de juíza, logo abaixo do bico, e o fecho de ouro da toga.
COLARINHO = """
KrrqrrK
.KrKrK.
.KqKqK.
..K.K..
"""


def juiza(k: int) -> np.ndarray:
    """De toga, batendo o martelinho de juiz na base de madeira: no alto (0), descendo (1), a batida com a faísca e a
    poeira (2), o quique de 1 px (3) e de volta ao alto (4)."""
    f = corpo_parada()
    Yg, Xg = np.mgrid[0:QH, 0:QW]
    toga(f, (Yg >= 15) & (Yg <= 27))
    # a frente da toga: a costura mais clara e o fecho de ouro
    for y in range(19, 27):
        if f[y, 24, 3]:
            pinta(f, y, 24, "h" if y % 3 else "g")
    desenho(f, 15, 21, COLARINHO)
    pinta(f, 19, 24, "U"); pinta(f, 19, 25, "S")
    olhos(f, ["aberto", "baixo", "fechado", "baixo", "aberto"][k])
    base = corpo_parada()
    # a base de madeira (o bloco de som) à direita, no chão
    desenho(f, 24, 31, BLOCO_JUIZ)
    # o braço: a asa (de manga de toga) e o martelo
    mao, ang = [((33.5, 16.0), -90), ((32.0, 17.5), -45), ((31.0, 20.6), 0), ((31.0, 19.6), 0), ((33.5, 17.0), -90)][k]
    asa = np.zeros_like(f)
    if k in (0, 4):
        desenho(asa, int(mao[1]) - 0, int(mao[0]) - 2, ASA_XICARA_ALTA)
    elif k == 1:
        desenho(asa, int(mao[1]) - 1, int(mao[0]) - 3, ASA_XICARA_ALTA)
    else:
        desenho(asa, int(mao[1]) - 3, int(mao[0]) - 5, ASA_XICARA_BAIXA)
    # a manga: a asa vira toga, menos as pontas das penas perto da mão
    manga = (asa[..., 3] > 0) & (np.hypot(Yg + 0.5 - mao[1], Xg + 0.5 - mao[0]) > 2.6)
    toga(asa, manga)
    if k == 1:   # os riscos do golpe, atrás da cabeça que desce (um arco claro em volta da mão)
        for (y, x) in ((8, 34), (8, 35), (9, 36), (9, 37), (10, 38)):
            desenho(f, y, x, "q", alfa=170)
    letras(f, martelo_juiz(*mao, ang))
    m = asa[..., 3] > 0
    f[m] = asa[m]
    contornar(f)
    if k == 2:
        # a batida: a faísca dourada no ponto, a poeira dos dois lados e a luz no tampo
        desenho(f, 18, 39, FAISCA_G)
        desenho(f, 22, 30, "q.\n.q")
        desenho(f, 22, 41, ".q\nq.")
        Yb = (Yg >= 25) & (Yg <= 27) & (Xg >= 32) & (Xg <= 40)
        luz_em(f, Yb, "V", 90)
    elif k == 3:
        desenho(f, 20, 40, FAISCA_P)
        desenho(f, 23, 29, "q")
        desenho(f, 23, 42, "q")
    return objetos(f, base)


def transferidor_raster(cy: float, cx: float, giro: float, braco: float, R: float = 5.7, janela: float = 2.6):
    """O transferidor de latão (meia-lua com a régua embaixo e a janela vazada) com centro (cy, cx), girado `giro`
    graus (negativo: a meia-lua tomba para a esquerda), e o braço de aço a `braco` graus da régua. Devolve o objeto
    ({(y, x): letra}) e a máscara da janela (onde aparece o que está atrás: o olho)."""
    g = np.radians(giro)
    campo, vao = {}, set()
    for y in range(QH):
        for x in range(QW):
            px, py = x + 0.5 - cx, y + 0.5 - cy
            # coordenadas da peça: ul para a direita ao longo da régua, vl para cima
            ul = px * np.cos(g) + py * np.sin(g)
            vl = px * np.sin(g) - py * np.cos(g)
            r = np.hypot(ul, vl)
            if vl >= -0.05 and r <= R:
                if r < janela:
                    vao.add((y, x))
                    continue
                th = np.degrees(np.arctan2(vl, ul))
                luz = (-ul * 0.55 + vl * 0.85) / R
                marca = abs(((th + 15) % 30) - 15) < 4.5
                if r > R - 1.1:
                    if marca and 10 < th < 170:
                        l = "P"                               # as marcas de 30 em 30 graus, entalhadas na borda
                    else:
                        l = "W" if luz > 0.55 else "V" if luz > 0.2 else "U" if luz > -0.2 else "T"
                elif r > R - 2.0 and abs(th - 90) < 5:
                    l = "P"                                   # a marca dos 90 graus, mais longa
                elif r < janela + 0.9:
                    l = "Q" if luz > 0 else "P"               # o chanfro da janela, na sombra
                else:
                    l = "T" if luz > 0.25 else "S" if luz > -0.3 else "R"
                campo[(y, x)] = l
            elif -1.9 <= vl < -0.05 and abs(ul) <= R:
                l = "U" if vl > -1.0 else ("P" if int(np.floor(ul + 40)) % 2 == 0 and abs(ul) < R - 1 else "R")
                campo[(y, x)] = l
    # o braço de aço, do centro até passar o arco
    b = np.radians(braco)
    for y in range(QH):
        for x in range(QW):
            px, py = x + 0.5 - cx, y + 0.5 - cy
            ul = px * np.cos(g) + py * np.sin(g)
            vl = px * np.sin(g) - py * np.cos(g)
            u = ul * np.cos(b) + vl * np.sin(b)
            w = -ul * np.sin(b) + vl * np.cos(b)
            if -0.3 <= u <= R + 1.3 and abs(w) <= 0.62:
                campo[(y, x)] = "r" if w > 0 else "o"
                vao.discard((y, x))
    campo[(int(np.floor(cy)), int(np.floor(cx)))] = "W"
    return campo, vao


def transferidor(k: int) -> np.ndarray:
    """O transferidor de latão erguido pela asa junto do olho direito, que mira pela borda dele; o olho de fora fica
    apertado. A cabeça tomba um pouco para a esquerda junto com o transferidor (medindo), o braço de aço abre até o
    ângulo e a faísca acende na marca; depois a cabeça volta."""
    f = corpo_parada()
    # o olho de fora aperta (o que mede é o direito, colado no transferidor)
    for y, x in ((10, 22), (10, 23), (11, 22), (11, 23)):
        pinta(f, y, x, "r")
    pinta(f, 11, 21, "q"); pinta(f, 11, 22, "k"); pinta(f, 11, 23, "k"); pinta(f, 10, 23, "o")
    if k == 3:     # o olho que mede pisca quando acha o ângulo
        pinta(f, 10, 27, "o"); pinta(f, 11, 26, "k"); pinta(f, 11, 27, "k")
    base = corpo_parada()
    # a cabeça tomba: o alto do capuz anda 1 px para a esquerda nos quadros 2 e 3
    tomba = [0, 0, 1, 1, 0][k]
    if tomba:
        regiao(f, 2, 6, 12, 32, 0, -1)
    contornar(f)
    giro = [0, -8, -15, -15, -8][k]
    braco = [24, 40, 58, 58, 42][k]
    cy, cx = 12.0, 34.0
    # a asa que segura, saindo do lado do corpo; a ponta encosta embaixo da régua
    desenho(f, 13, 29, ASA_XICARA_BAIXA)
    campo, vao = transferidor_raster(cy, cx, giro, braco, R=6.4, janela=2.7)
    letras(f, campo)
    for (y, x) in vao:              # a janela vazada mostra o que está atrás (o fundo, ou a borda do rosto)
        if base[y, x, 3] == 0:
            f[y, x] = 0
    # a faísca na marca quando o braço chega no ângulo
    if k in (2, 3):
        b = np.radians(braco - giro)
        sx, sy = cx + 7.0 * np.cos(b), cy - 7.0 * np.sin(b)
        desenho(f, int(sy) - 2, int(sx) - 2, FAISCA_G if k == 2 else FAISCA_P)
    return objetos(f, base)

POSES = {"apontando": apontando, "comemorando": comemorando, "pensando": pensando, "consolando": consolando,
         "livro": livro, "capelo": capelo, "cafe": cafe, "voo-curto": voo_curto, "assistindo": assistindo,
         "piscando": piscando,
         "pipoca": pipoca, "fones": fones, "anotando": anotando, "claquete": claquete,
         "cochilando": cochilando,
         "alarme": alarme, "lupa": lupa, "relogio": relogio, "radiografia": radiografia, "martelinho": martelinho,
         "carimbo": carimbo, "degrau": degrau, "corrimao": corrimao, "juiza": juiza, "transferidor": transferidor}


# As poses de dezembro entram no fim para manter os recortes das aulas.
ESTRELA = """
.....K.....
....KWK....
....KWK....
.KKKWVUKKK.
KWWWWVUUSSK
.KWVVUUSRK.
..KUUUSRK..
..KVUSRRK..
.KVURKRRBK.
.KSKK.KKBK.
..K.....K..
"""
AMPULHETA = """
KKKKKKKKK
KWMUUSRRK
.KKKKKKK.
.KrqqqoK.
.KWVVUSK.
..KqUoK..
...KqK...
..KrqoK..
.KrqqqoK.
.KqUMUSK.
.KKKKKKK.
KWMUUSRRK
KKKKKKKKK
"""
OSSO = """
.KK...........KK.
KrrK.........KrrK
KrqrKKKKKKKKKrrqK
.KqrrrrrrrrrrrqK.
KrrKKKKKKKKKKKoqK
KqooK.......KoooK
.KKK.........KKK.
"""
TROFEU = """
..KKKKKKKKK..
..KWWVVUSRK..
KKKUSSSSRRKKK
KWKWVUUUSRKRK
KUKWVUSUSRKRK
.KKUVUWURRKK.
..KKVUSRRKK..
....KKUKK....
.....KSK.....
....KUSRK....
..KKKKKKKKK..
..KHGWUSBGK..
..KKKKKKKKK..
"""
PRANCHETA = """
.KKKKKKKKKK.
KGGGKKKKGGGK
KIrKoqpoKqGK
KIrqKKKKqqGK
KIrrrrrrqqGK
KIrrriiiqqGK
KIrrrrrrqqGK
KIrrriiiqqGK
KIrrrrrrqqGK
KIrrriiiqqGK
KIrrrrrrqqGK
KGoqqqqqqoGK
.KKKKKKKKKK.
"""
LUNETA = """
...........KKKK.
.......KKKKWRKzK
...KKKKUYggWSKYK
KKKUSggUYXXUSKYK
KUgURXXURKKKSKXK
KKKRRKKKK..KKKK.
...KK...........
"""


def aula(nome, k):
    f = corpo_parada()
    dy = [0, -1, -2, -1, 0][k]
    if nome in ("estrela", "trofeu"):
        olhos(f, "fechado" if k == 2 else "aberto")
        base = f.copy()
        desenho(f, 17 + dy, 27, ASA_CONSOLO[int(k in (1, 2, 3))])
        if nome == "estrela":
            desenho(f, 6 + dy, 30, ESTRELA)
        else:
            desenho(f, 5 + dy, 29, TROFEU)
        if k in (1, 2, 3):
            desenho(f, 7 + dy, 9 + k, FAISCA_P)
            desenho(f, 3 + dy, 38 - k, FAISCA_P)
    elif nome == "luneta":
        olhos(f, "meio" if k == 3 else "aberto")
        base = f.copy()
        desenho(f, 14, 27, ASA_CONSOLO[1])
        desenho(f, 7, 27, LUNETA)
        desenho(f, 1 + abs(k - 2), 31 + k, FAISCA_P)
        if k == 2:
            pinta(f, 9, 41, "r")
    else:
        olhos(f, "baixo" if k != 3 else "meio")
        base = f.copy()
        if nome == "osso":
            desenho(f, 18 + dy, 15, OSSO)
            desenho(f, 22 + dy, 16, PONTAS_LIVRO)
            if k == 2:
                desenho(f, 13, 31, FAISCA_P)
        elif nome == "ampulheta":
            desenho(f, 15, 19, AMPULHETA)
            desenho(f, 22, 16, PONTAS_LIVRO)
            for i in range(k):
                pinta(f, 19, 21 + i, "q")
                pinta(f, 23, 21 + i, "U")
            pinta(f, 20 + k % 4, 23, "S")
        else:
            desenho(f, 15, 18, PRANCHETA)
            desenho(f, 22, 16, PONTAS_LIVRO)
            for i in range(min(k + 1, 3)):
                desenho(f, 19 + 2*i, 20, ".h\nh.")
            if k == 3:
                desenho(f, 14, 30, FAISCA_P)
    return objetos(f, base)


NOVAS = ["estrela", "ampulheta", "prancheta", "osso", "luneta", "trofeu"]
LINHAS.extend(NOVAS)
for nome in NOVAS:
    POSES[nome] = lambda k, pose=nome: aula(pose, k)


def main() -> None:
    folha = np.zeros((QH * len(LINHAS), QW * NQ, 4), np.uint8)
    for li, nome in enumerate(LINHAS):
        for k in range(NQ):
            q = POSES[nome](k)
            assert q.shape == (QH, QW, 4)
            folha[li * QH:(li + 1) * QH, k * QW:(k + 1) * QW] = q
    # Nenhuma cor fora da paleta da folha do Tales (o vapor e a luz da tela, que misturam, são as exceções).
    img = Image.fromarray(folha, "RGBA")
    img.save(SAIDA, optimize=True)
    print(SAIDA.relative_to(RAIZ), img.size, SAIDA.stat().st_size, "bytes")
    if "--previa" in sys.argv:
        destino = Path(sys.argv[sys.argv.index("--previa") + 1]); destino.mkdir(parents=True, exist_ok=True)
        f = Image.new("RGBA", img.size, (232, 228, 214, 255)); f.alpha_composite(img)
        f.resize((img.width * 6, img.height * 6), Image.NEAREST).save(destino / "coruja-poses-6x.png")


if __name__ == "__main__":
    main()
