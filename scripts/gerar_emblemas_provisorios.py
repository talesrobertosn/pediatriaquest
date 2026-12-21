"""Desenha em pixel art os emblemas que ainda não têm arte feita à mão.

Estilo obrigatório: pixel art com pegada de RPG medieval (docs/emblemas.md).

Cada família tem uma silhueta própria (chama, calendário, escudo, cristal,
mapa, espadas, raio, alvo, coração alado, troféu, lua, sol, medalha), desenhada
numa grade de 32x32 com contorno, luz no alto à esquerda e sombra embaixo à
direita, e ampliada 4x sem suavização para 128x128. O metal segue o nível
(bronze, prata, ouro, esmeralda, lendário); ouro em diante ganha gemas e
brilhos, e o lendário uma aura roxa. Dentro da família, cada degrau acrescenta
um detalhe (mais dias marcados, mais espadas, chama maior).

Nunca sobrescreve arte feita à mão (ARTE_PROPRIA) e grava a lista de ids com
arte em src/dados/imagensEmblemas.ts.

Uso: python3 scripts/gerar_emblemas_provisorios.py
"""
from __future__ import annotations

import math
import re
import struct
import zlib
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
PASTA = RAIZ / "public" / "emblemas"
LISTA = RAIZ / "src" / "dados" / "imagensEmblemas.ts"
CATALOGO = RAIZ / "src" / "estado" / "conquistas.ts"

# Artes feitas à mão (PixelLab): nunca são geradas nem substituídas aqui.
ARTE_PROPRIA = {"questoes-100", "questoes-250", "questoes-500", "questoes-1000", "questoes-3000", "fogueira", "sequencia-3"}

N = 32
Cor = tuple[int, int, int, int]


def hexa(c: str, a: int = 255) -> Cor:
    return int(c[1:3], 16), int(c[3:5], 16), int(c[5:7], 16), a


def misturar(a: Cor, b: Cor, t: float) -> Cor:
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3)) + (255,)  # type: ignore[return-value]


# Rampa de cada metal: contorno, sombra, base, luz, brilho.
METAIS = {
    "bronze": ["#3b1d0c", "#7a4220", "#b8733f", "#e3a26b", "#f7d2ae"],
    "prata": ["#232c30", "#5f6d72", "#9eacb1", "#d4dde0", "#ffffff"],
    "ouro": ["#3d2804", "#946512", "#d9a23a", "#f5cd6b", "#fff4cf"],
    "esmeralda": ["#04241f", "#0d5247", "#23907a", "#5cc9ad", "#d2fbef"],
    "lendario": ["#1c0633", "#4b1d7a", "#8448cf", "#b98cf0", "#f3e6ff"],
}
CHAMAS = {  # cor externa, meio e núcleo da chama por nível
    "bronze": ["#c2410c", "#f97316", "#fed7aa"],
    "prata": ["#1d4ed8", "#60a5fa", "#e0f2fe"],
    "ouro": ["#d97706", "#fbbf24", "#fef9c3"],
    "esmeralda": ["#047857", "#34d399", "#d1fae5"],
    "lendario": ["#7e22ce", "#c084fc", "#fae8ff"],
}
VERMELHO = ["#4c0d0d", "#8f1d1d", "#d33a3a", "#f07a6a", "#ffd2c9"]
PERGAMINHO = ["#4a3418", "#9c7a45", "#d9bf86", "#f2e3bb", "#fff8e6"]
MADEIRA = ["#2a1608", "#5c3415", "#8a5226", "#b47a45", "#d9a877"]
NOITE = ["#0b1330", "#1e2a5a", "#34478f", "#6a7fd1", "#dfe6ff"]
FITAS = ["#b3423a", "#14655e", "#2b5fa8", "#c9952f", "#7b3fa0", "#1f7a4d", "#d06a1f", "#3a3a3a"]


class Tela:
    def __init__(self) -> None:
        self.px: list[list[Cor | None]] = [[None] * N for _ in range(N)]

    def ponto(self, x: int, y: int, c: Cor) -> None:
        if 0 <= x < N and 0 <= y < N:
            self.px[y][x] = c

    def camada(self, mascara: set[tuple[int, int]], rampa: list[str], contorno: bool = True) -> None:
        """Pinta uma forma: base, luz no alto/esquerda, sombra embaixo/direita e contorno."""
        r = [hexa(c) for c in rampa]
        for (x, y) in mascara:
            cima, esq = (x, y - 1) not in mascara, (x - 1, y) not in mascara
            baixo, dir_ = (x, y + 1) not in mascara, (x + 1, y) not in mascara
            c = r[2]
            if cima or esq:
                c = r[3]
            if baixo or dir_:
                c = r[1]
            self.ponto(x, y, c)
        if contorno:
            for (x, y) in mascara:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    v = (x + dx, y + dy)
                    if v not in mascara and 0 <= v[0] < N and 0 <= v[1] < N:
                        atual = self.px[v[1]][v[0]]
                        if atual is None or atual[3] < 255:
                            self.ponto(v[0], v[1], r[0])

    def pintar(self, mascara: set[tuple[int, int]], c: str) -> None:
        for (x, y) in mascara:
            self.ponto(x, y, hexa(c))

    def aura(self, c: str) -> None:
        """Brilho translúcido em volta de tudo o que já foi desenhado."""
        cheio = {(x, y) for y in range(N) for x in range(N) if self.px[y][x] is not None}
        for raio, alfa in ((1, 150), (2, 70)):
            borda = set()
            for (x, y) in cheio:
                for dx in range(-raio, raio + 1):
                    for dy in range(-raio, raio + 1):
                        v = (x + dx, y + dy)
                        if v not in cheio and 0 <= v[0] < N and 0 <= v[1] < N and abs(dx) + abs(dy) <= raio + 1:
                            borda.add(v)
            for (x, y) in borda:
                if self.px[y][x] is None:
                    self.ponto(x, y, hexa(c, alfa))
            cheio |= borda

    def brilho(self, x: int, y: int, c: str = "#ffffff") -> None:
        for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
            self.ponto(x + dx, y + dy, hexa(c, 255 if (dx, dy) == (0, 0) else 200))


# ---------- formas ----------
def circulo(cx: float, cy: float, r: float) -> set[tuple[int, int]]:
    return {(x, y) for y in range(N) for x in range(N) if (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r}


def retangulo(x0: int, y0: int, x1: int, y1: int) -> set[tuple[int, int]]:
    return {(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)}


def poligono(pontos: list[tuple[float, float]]) -> set[tuple[int, int]]:
    saida = set()
    for y in range(N):
        for x in range(N):
            px, py, dentro = x + 0.5, y + 0.5, False
            for i in range(len(pontos)):
                (x1, y1), (x2, y2) = pontos[i], pontos[i - 1]
                if (y1 > py) != (y2 > py) and px < (x2 - x1) * (py - y1) / (y2 - y1) + x1:
                    dentro = not dentro
            if dentro:
                saida.add((x, y))
    return saida


def linha(x0: float, y0: float, x1: float, y1: float, espessura: float = 1.0) -> set[tuple[int, int]]:
    saida = set()
    passos = int(max(abs(x1 - x0), abs(y1 - y0)) * 3) + 1
    for i in range(passos + 1):
        t = i / passos
        saida |= circulo(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, espessura / 2 + 0.35)
    return saida


# ---------- famílias ----------
def chama(t: Tela, nivel: str, degrau: int) -> None:
    externa, meio, nucleo = CHAMAS[nivel]
    t.camada(retangulo(8, 25, 23, 27) | retangulo(10, 28, 21, 29), MADEIRA)
    altura = 6 + degrau
    topo = max(2, 18 - altura)
    corpo = poligono([(16, topo), (22.5, 13), (24, 19), (21, 25), (11, 25), (8, 19), (10, 14), (12.5, 17)])
    t.camada(corpo, [_hex(misturar(hexa(externa), hexa("#000000"), 0.45)), externa, externa, meio, nucleo])
    t.pintar(poligono([(16, topo + 6), (19.5, 16), (20, 21), (17.5, 24.5), (14.5, 24.5), (12, 21), (13, 17)]), meio)
    t.pintar(poligono([(16, topo + 11), (18, 19.5), (17.6, 23.5), (14.4, 23.5), (14, 20)]), nucleo)


def _hex(c: Cor) -> str:
    return "#%02x%02x%02x" % c[:3]


def calendario(t: Tela, nivel: str, degrau: int) -> None:
    t.camada(retangulo(6, 8, 25, 27), PERGAMINHO)
    t.camada(retangulo(6, 6, 25, 11), METAIS[nivel])
    for x in (10, 21):
        t.camada(retangulo(x, 3, x + 1, 8), ["#222222", "#555555", "#777777", "#999999", "#cccccc"])
    marcados = min(12, (degrau + 1) * 2 - 1)
    k = 0
    for linha_ in range(3):
        for col in range(4):
            x, y = 9 + col * 4, 14 + linha_ * 4
            if k < marcados:
                t.pintar(linha(x, y + 1, x + 1, y + 2) | linha(x + 1, y + 2, x + 3, y), "#b3423a")
            else:
                t.pintar(retangulo(x, y, x + 2, y + 2), "#c9b07a")
            k += 1


def escudo(t: Tela, nivel: str, degrau: int) -> None:
    forma = poligono([(5, 5), (27, 5), (27, 15), (24, 22), (16, 29), (8, 22), (5, 15)])
    t.camada(forma, METAIS[nivel])
    t.camada(poligono([(8, 8), (24, 8), (24, 15), (21.5, 20.5), (16, 25.5), (10.5, 20.5), (8, 15)]), ["#0b3a35", "#14655e", "#1f7a6d", "#2b9583", "#7fd3c2"], contorno=False)
    t.camada(linha(11, 15.5, 14.5, 19.5, 2.2) | linha(14.5, 19.5, 21.5, 11, 2.2), ["#0d3b1f", "#e8f7ee", "#ffffff", "#ffffff", "#ffffff"], contorno=False)


def cristal(t: Tela, nivel: str, degrau: int) -> None:
    rampa = METAIS[nivel] if nivel != "bronze" else ["#3b1d0c", "#a3502a", "#e07a3f", "#f5a56b", "#ffe1c4"]
    t.camada(poligono([(16, 3), (26, 12), (16, 29), (6, 12)]), rampa)
    t.pintar(linha(6.5, 12, 25.5, 12, 0.6), rampa[1])
    t.pintar(linha(16, 3.5, 12, 12, 0.6) | linha(16, 3.5, 20, 12, 0.6), rampa[3])
    t.pintar(linha(12, 12, 16, 28, 0.6) | linha(20, 12, 16, 28, 0.6), rampa[1])
    t.brilho(11, 9)


def mapa(t: Tela, nivel: str, degrau: int) -> None:
    t.camada(retangulo(6, 7, 25, 25), PERGAMINHO)
    t.camada(retangulo(4, 5, 7, 27), METAIS[nivel])
    t.camada(retangulo(24, 5, 27, 27), METAIS[nivel])
    t.pintar(linha(9, 21, 12, 17, 0.8) | linha(12, 17, 15, 19, 0.8) | linha(15, 19, 18, 13, 0.8), "#9c7a45")
    t.pintar(linha(18, 10, 22, 14, 1.4) | linha(22, 10, 18, 14, 1.4), "#b3423a")
    for i in range(min(degrau + 1, 3)):
        t.pintar(circulo(10 + i * 4, 11, 1.1), "#14655e")


def espadas(t: Tela, nivel: str, degrau: int) -> None:
    def espada(x0: float, y0: float, x1: float, y1: float) -> None:
        t.camada(linha(x0, y0, x1, y1, 2.2), METAIS["prata"] if nivel != "prata" else METAIS["ouro"])
        dx, dy = x1 - x0, y1 - y0
        comp = math.hypot(dx, dy)
        ux, uy = dx / comp, dy / comp
        gx, gy = x1 - ux * 6, y1 - uy * 6
        t.camada(linha(gx - uy * 4, gy + ux * 4, gx + uy * 4, gy - ux * 4, 2), METAIS[nivel])
        t.camada(linha(gx + ux * 0.5, gy + uy * 0.5, x1 + ux * 1.5, y1 + uy * 1.5, 2.2), MADEIRA)
    espada(6, 6, 25, 25)
    if degrau >= 1:
        espada(26, 6, 7, 25)
    if degrau >= 2:
        t.camada(poligono([(11, 21), (21, 21), (21, 26), (16, 30), (11, 26)]), METAIS[nivel])
    if degrau >= 3:
        t.camada(poligono([(10, 7), (12, 3), (14, 6), (16, 2), (18, 6), (20, 3), (22, 7), (22, 9), (10, 9)]), METAIS["ouro"])


def raio(t: Tela, nivel: str, degrau: int) -> None:
    t.camada(circulo(16, 16, 13.5), ["#0b3a35", "#123f3a", "#14655e", "#1d7a6f", "#2b9583"])
    t.camada(poligono([(18, 3), (8, 18), (15, 18), (12, 29), (24, 13), (17, 13), (21, 3)]), METAIS[nivel])
    for i in range(degrau):
        t.brilho(6 + i * 3, 7 + (i % 2) * 2, "#fff4cf")


def alvo(t: Tela, nivel: str, degrau: int) -> None:
    t.camada(circulo(15, 17, 13), METAIS[nivel])
    t.camada(circulo(15, 17, 10.5), VERMELHO, contorno=False)
    t.pintar(circulo(15, 17, 7.8), "#fff8e6")
    t.pintar(circulo(15, 17, 5.2), "#d33a3a")
    t.pintar(circulo(15, 17, 2.6), "#fff8e6")
    t.camada(linha(15, 17, 28, 4, 1.4), MADEIRA)
    t.camada(poligono([(27, 2), (31, 2), (29, 6), (28, 5)]) | poligono([(29, 5), (31, 7), (27, 7)]), METAIS["prata"])


def coracao(t: Tela, nivel: str, degrau: int) -> None:
    asa = poligono([(14, 12), (2, 6), (4, 11), (1, 12), (4, 16), (2, 18), (8, 19), (14, 18)])
    asa2 = {(N - 1 - x, y) for (x, y) in asa}
    t.camada(asa, METAIS[nivel])
    t.camada(asa2, METAIS[nivel])
    t.camada(circulo(12.5, 13, 5) | circulo(19.5, 13, 5) | poligono([(7.7, 14.5), (24.3, 14.5), (16, 26)]), VERMELHO)
    t.brilho(11, 11, "#ffd2c9")


def trofeu(t: Tela, nivel: str, degrau: int) -> None:
    taca = poligono([(7, 5), (25, 5), (24, 13), (20, 18), (12, 18), (8, 13)])
    alcas = linha(6, 8, 4, 12, 1.4) | linha(4, 12, 9, 15, 1.4) | linha(26, 8, 28, 12, 1.4) | linha(28, 12, 23, 15, 1.4)
    t.camada(alcas, METAIS[nivel])
    t.camada(taca | retangulo(14, 18, 17, 22) | retangulo(10, 23, 21, 25) | retangulo(8, 26, 23, 28), METAIS[nivel])
    t.pintar(retangulo(10, 26, 21, 27), "#5c3415")
    t.brilho(11, 8)
    if degrau >= 1:
        t.pintar(circulo(16, 10, 2), "#d33a3a")


def lua(t: Tela, nivel: str, degrau: int) -> None:
    t.camada(circulo(16, 16, 14), NOITE)
    t.camada(circulo(14, 16, 9) - circulo(18, 13, 8), METAIS[nivel])
    for (x, y) in ((22, 8), (25, 17), (19, 24), (8, 7)):
        t.brilho(x, y, "#fff4cf")


def sol(t: Tela, nivel: str, degrau: int) -> None:
    raios = set()
    for i in range(8):
        a = i * math.pi / 4
        raios |= linha(16 + math.cos(a) * 9, 16 + math.sin(a) * 9, 16 + math.cos(a) * 14, 16 + math.sin(a) * 14, 2.2)
    t.camada(raios, METAIS["ouro"])
    t.camada(circulo(16, 16, 8), METAIS[nivel] if nivel != "ouro" else ["#7c2d12", "#c2410c", "#f97316", "#fdba74", "#fff7ed"])
    t.brilho(13, 13, "#fff4cf")


def medalha(t: Tela, nivel: str, degrau: int) -> None:
    fita = FITAS[degrau % len(FITAS)]
    escura = _hex(misturar(hexa(fita), hexa("#000000"), 0.45))
    t.camada(poligono([(8, 0), (13, 0), (17, 12), (12, 12)]), [escura, escura, fita, fita, fita])
    t.camada(poligono([(19, 0), (24, 0), (20, 12), (15, 12)]), [escura, escura, fita, fita, fita])
    t.camada(circulo(16, 20, 11), METAIS[nivel])
    t.camada(circulo(16, 20, 7.5), METAIS[nivel], contorno=False)
    osso = linha(11.5, 15.5, 20.5, 24.5, 1.6) | linha(20.5, 15.5, 11.5, 24.5, 1.6)
    t.pintar(osso, "#fff8e6")
    for (x, y) in ((11, 15), (20, 15), (11, 24), (20, 24)):
        t.pintar(circulo(x + 0.5, y + 0.5, 1.4), "#fff8e6")


CORES_TEMA = ["#b3423a", "#2b5fa8", "#1f7a4d", "#c9952f", "#7b3fa0", "#d06a1f", "#14655e", "#c2417a", "#3a6ea5", "#8a5226", "#4b5563"]


def estandarte(t: Tela, nivel: str, degrau: int) -> None:
    cor = CORES_TEMA[degrau % len(CORES_TEMA)]
    escura = _hex(misturar(hexa(cor), hexa("#000000"), 0.45))
    clara = _hex(misturar(hexa(cor), hexa("#ffffff"), 0.35))
    t.camada(retangulo(6, 3, 7, 30), MADEIRA)
    t.camada(circulo(6.5, 3, 2), METAIS["ouro"])
    t.camada(poligono([(8, 5), (27, 5), (27, 24), (17.5, 19), (8, 24)]), [escura, escura, cor, clara, clara])
    osso = linha(13, 9, 22, 16, 1.6) | linha(22, 9, 13, 16, 1.6)
    t.pintar(osso, "#fff8e6")
    for (x, y) in ((13, 9), (22, 9), (13, 16), (22, 16)):
        t.pintar(circulo(x + 0.5, y + 0.5, 1.3), "#fff8e6")
    t.camada(retangulo(8, 4, 27, 5), METAIS[nivel])


def ampulheta(t: Tela, nivel: str, degrau: int) -> None:
    t.camada(retangulo(7, 3, 24, 5) | retangulo(7, 26, 24, 28), MADEIRA)
    t.camada(poligono([(9, 6), (22, 6), (17, 15.5), (22, 25), (9, 25), (14, 15.5)]), ["#2f3a3e", "#9fc3d6", "#cfe6f2", "#eef8fd", "#ffffff"])
    areia = ["#7a4a12", "#c98a2e", "#e8b34f", "#f5d58a", "#fff1c2"]
    t.camada(poligono([(11, 8), (20, 8), (16.5, 13), (14.5, 13)]), areia, contorno=False)
    altura = 3 + degrau * 2
    t.camada(poligono([(15.5, 24.5 - altura), (21, 24.5), (10, 24.5)]), areia, contorno=False)
    t.pintar(retangulo(15, 15, 16, 22), "#e8b34f")
    t.camada(retangulo(7, 6, 8, 25) | retangulo(23, 6, 24, 25), METAIS[nivel])


def estrela(t: Tela, nivel: str, degrau: int) -> None:
    pts = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5
        r = 14 if i % 2 == 0 else 6
        pts.append((16 + math.cos(a) * r, 17 + math.sin(a) * r))
    t.camada(poligono(pts), METAIS[nivel] if nivel != "bronze" else ["#3b1d0c", "#a3502a", "#e07a3f", "#f5a56b", "#ffe1c4"])
    t.brilho(12, 12)


def pena(t: Tela, nivel: str, degrau: int) -> None:
    t.camada(retangulo(4, 14, 22, 28), PERGAMINHO)
    for y in (17, 20, 23):
        t.pintar(linha(7, y, 19, y, 0.6), "#9c7a45")
    t.camada(poligono([(27, 2), (30, 5), (17, 20), (14, 21), (15, 18)]), ["#3a3a3a", "#d4dde0", "#f4f7f8", "#ffffff", "#ffffff"])
    t.pintar(linha(28, 3.5, 15.5, 19.5, 0.6), "#9eacb1")
    t.camada(retangulo(4, 12, 22, 13) | retangulo(4, 28, 22, 29), METAIS[nivel])


def alvorada(t: Tela, nivel: str, degrau: int) -> None:
    t.camada(circulo(16, 16, 14), ["#3b1d0c", "#d06a1f", "#f59e0b", "#fbbf24", "#fef3c7"])
    t.camada(circulo(16, 21, 7) & retangulo(0, 0, 31, 21), METAIS["ouro"], contorno=False)
    t.pintar(retangulo(3, 21, 28, 22), "#7a4220")
    t.camada(retangulo(3, 23, 28, 27) & circulo(16, 16, 13.4), ["#0d5247", "#0d5247", "#23907a", "#5cc9ad", "#d2fbef"], contorno=False)
    for i in range(5):
        a = math.pi + i * math.pi / 4
        t.pintar(linha(16 + math.cos(a) * 9, 21 + math.sin(a) * 9, 16 + math.cos(a) * 12, 21 + math.sin(a) * 12, 1), "#fff4cf")


def lanterna(t: Tela, nivel: str, degrau: int) -> None:
    t.camada(circulo(16, 17, 14), NOITE)
    t.camada(linha(16, 3, 16, 7, 1.2), METAIS["prata"])
    t.camada(retangulo(11, 7, 20, 9) | retangulo(11, 24, 20, 26), METAIS[nivel])
    t.camada(retangulo(12, 10, 19, 23), ["#7c2d12", "#f59e0b", "#fbbf24", "#fde68a", "#fffbeb"])
    t.pintar(retangulo(15, 13, 16, 20), "#fffbeb")
    t.camada(retangulo(11, 10, 11, 23) | retangulo(20, 10, 20, 23), METAIS[nivel], contorno=False)
    for (x, y) in ((6, 9), (25, 12), (8, 24)):
        t.brilho(x, y, "#fff4cf")


def martelo(t: Tela, nivel: str, degrau: int) -> None:
    """Primeiros passos: o martelo ortopédico, cabo de madeira e cabeça de aço."""
    t.camada(linha(6, 28, 18, 14, 2.4), MADEIRA)
    t.pintar(linha(7, 26, 16.5, 15, 0.5), "#b47a45")
    t.camada(linha(4.5, 29.5, 7.5, 26.5, 3), ["#1f1206", "#3a2210", "#4f2e14", "#6b4220", "#8a5a30"])
    ux, uy = 0.75, 0.66
    vx, vy = -uy, ux
    cx, cy, meia, larg = 20.5, 11.5, 9.5, 3.6
    canto = lambda su, sv: (cx + ux * meia * su + vx * larg * sv, cy + uy * meia * su + vy * larg * sv)
    t.camada(poligono([canto(-1, -1), canto(1, -1), canto(1, 1), canto(-1, 1)]), METAIS["prata"])
    for su in (-1, 1):
        f = 0.78 * su
        t.camada(poligono([(cx + ux * meia * f + vx * larg * 1.15 * sv, cy + uy * meia * f + vy * larg * 1.15 * sv) for sv in (-1, 1)]
                          + [(cx + ux * meia * su * 1.05 + vx * larg * 1.15 * sv, cy + uy * meia * su * 1.05 + vy * larg * 1.15 * sv) for sv in (1, -1)]),
                 ["#232c30", "#4a565b", "#7d8b90", "#b7c3c7", "#ffffff"])
    t.camada(circulo(18.3, 14.2, 2.2), METAIS["bronze"])
    t.brilho(18, 8)
    for (x, y) in ((5, 6), (27, 25)):
        t.brilho(x, y, "#fff4cf")


def louros(t: Tela, cx: float, cy: float, r: float) -> None:
    folhas = ["#173d12", "#2f6b22", "#4f9a35", "#86c95a", "#d4f5b0"]
    for lado in (-1, 1):
        for i in range(7):
            a = math.radians(100 + i * 22)
            x, y = cx - lado * math.cos(a) * r, cy + math.sin(a) * r
            t.camada(circulo(x, y, 1.15) | circulo(x - lado * 0.9, y - 0.9, 0.9), folhas)


def preceptor(t: Tela, nivel: str, degrau: int) -> None:
    """Preceptor: ouro, louros, três gemas e uma estrela no topo."""
    verde, verde_escuro = "#1f7a4d", "#0d3b24"
    fita = [verde_escuro, verde_escuro, verde, verde, "#5cc98a"]
    t.camada(poligono([(8, 0), (13, 0), (16, 8), (12, 8)]), fita)
    t.camada(poligono([(19, 0), (24, 0), (20, 8), (16, 8)]), fita)
    t.pintar(retangulo(10, 0, 10, 4) | retangulo(21, 0, 21, 4), "#f5cd6b")
    cx, cy = 16, 18.5
    louros(t, cx, cy, 11.4)
    t.camada(circulo(cx, cy, 8.8), METAIS["ouro"])
    t.camada(circulo(cx, cy, 6.2), ["#3d2804", "#5c3d0d", "#6e4a14", "#8a5e17", "#b07a1c"], contorno=False)
    t.pintar(circulo(cx, cy, 6.2) - circulo(cx, cy, 5.5), "#3d2804")
    t.pintar(linha(12.8, 15.3, 19.2, 21.7, 1.3), "#fff8e6")
    for (x, y) in ((12.3, 14.8), (19.7, 22.2)):
        t.pintar(circulo(x, y, 1.2), "#fff8e6")
    t.pintar(linha(19.4, 15.4, 13.4, 21.4, 0.9), "#d4dde0")
    t.pintar(linha(19.6, 15.2, 18, 16.8, 0.6), "#ffffff")
    for ang, c in ((150, "#2b5fa8"), (90, "#d33a3a"), (30, "#1f7a4d")):
        x, y = cx + math.cos(math.radians(ang)) * 7.6, cy + math.sin(math.radians(ang)) * 7.6
        escura = _hex(misturar(hexa(c), hexa("#000000"), 0.5))
        clara = _hex(misturar(hexa(c), hexa("#ffffff"), 0.45))
        t.camada(circulo(x, y, 1.7), [escura, escura, c, clara, clara])
        t.ponto(round(x - 1), round(y - 1), hexa("#ffffff"))
    pts = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5
        r = 5.8 if i % 2 == 0 else 2.6
        pts.append((cx + math.cos(a) * r, 7.4 + math.sin(a) * r))
    estrela_ = poligono(pts)
    t.pintar({(x + dx, y + dy) for (x, y) in estrela_ for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))}, "#3d2804")
    t.camada(estrela_, ["#3d2804", "#d9a23a", "#f5cd6b", "#fff4cf", "#ffffff"], contorno=False)
    t.brilho(12, 13, "#fff4cf")
    for (x, y) in ((4, 6), (28, 5)):
        t.brilho(x, y, "#fff4cf")


def coroa(t: Tela, nivel: str, lugar: int) -> None:
    """Coroa do pódio: ouro para o 1º, prata para o 2º, bronze para o 3º."""
    corpo = poligono([(4, 12), (10, 19), (16, 8), (22, 19), (28, 12), (26, 26), (6, 26)])
    t.camada(corpo, METAIS[nivel])
    t.camada(retangulo(6, 23, 26, 27), METAIS[nivel])
    for (x, y) in ((4, 11), (16, 6), (28, 11)):
        t.camada(circulo(x + 0.5, y + 0.5, 1.9), METAIS[nivel])
    joias = ["#d33a3a", "#2b5fa8", "#1f7a4d"]
    for i, x in enumerate((10, 16, 22)):
        t.pintar(circulo(x + 0.5, 25.0, 1.5), joias[(i + lugar) % 3])
    t.brilho(12, 15)
    if lugar == 1:
        t.brilho(27, 3, "#fff4cf")
        t.brilho(4, 4, "#fff4cf")


FORMAS = {
    "questoes": medalha, "sequencia": chama, "dias": calendario, "acertos": escudo, "dominadas": cristal,
    "temas": mapa, "sessoes": espadas, "maratona": raio, "precisao": alvo, "redencao": coracao,
    "gabarito": trofeu, "secreta-madrugada": lua, "secreta-fim-de-semana": sol,
    "mestre": estandarte, "resistencia": ampulheta, "colecao": estrela, "anotacoes": pena,
    "secreta-madrugador": alvorada, "secreta-sextou": lanterna,
    "questoes-50": martelo, "questoes-2000": preceptor,
}



# ================= Artes novas (06/10/2026): uma silhueta por emblema =================
OSSO = ["#4a3f2c", "#b9a98a", "#e9dfc6", "#fbf6ea", "#ffffff"]
PELE = ["#4a2a18", "#a8653b", "#d99a6c", "#f0c39d", "#ffe9d6"]
AZUL = ["#0b1f4a", "#1d4ed8", "#3b82f6", "#93c5fd", "#e0f2fe"]
ROXO = ["#2a0a3d", "#6b21a8", "#9333ea", "#c084fc", "#f3e8ff"]
LAVA = ["#3b0a05", "#9a1c0c", "#e2491d", "#fb923c", "#fde68a"]
PEDRA = ["#1c1917", "#44403c", "#78716c", "#a8a29e", "#e7e5e4"]


def chama_livre(t: Tela, nivel: str, cx: float, base: float, altura: float, larg: float) -> None:
    externa, meio, nucleo = CHAMAS[nivel]
    topo = base - altura
    corpo = poligono([(cx, topo), (cx + larg * .55, base - altura * .55), (cx + larg * .5, base - altura * .15), (cx + larg * .3, base),
                      (cx - larg * .3, base), (cx - larg * .5, base - altura * .15), (cx - larg * .55, base - altura * .5), (cx - larg * .15, base - altura * .62)])
    t.camada(corpo, [_hex(misturar(hexa(externa), hexa("#000000"), 0.45)), externa, externa, meio, nucleo])
    t.pintar(poligono([(cx, topo + altura * .35), (cx + larg * .3, base - altura * .3), (cx + larg * .18, base - 1), (cx - larg * .18, base - 1), (cx - larg * .3, base - altura * .3)]), meio)
    t.pintar(poligono([(cx, topo + altura * .6), (cx + larg * .14, base - altura * .15), (cx, base - 1.5), (cx - larg * .14, base - altura * .15)]), nucleo)


def disco(t: Tela, rampa: list[str], r: float = 14) -> None:
    t.camada(circulo(16, 16, r), rampa)


# ---- sequência: tocha, lampião, farol, cometa, vulcão, orbe, chama alada ----
def seq_tocha(t: Tela, nivel: str, degrau: int) -> None:
    t.camada(poligono([(14, 18), (18, 18), (17, 30), (15, 30)]), MADEIRA)
    t.camada(poligono([(11, 15), (21, 15), (19, 20), (13, 20)]), METAIS[nivel])
    t.pintar(retangulo(12, 16, 20, 16), hexa_str(METAIS[nivel][4]))
    chama_livre(t, nivel, 16, 15, 13, 12)


def hexa_str(c: str) -> str:
    return c


def seq_lampiao(t: Tela, nivel: str, degrau: int) -> None:
    t.camada(linha(11, 6, 16, 2, 1) | linha(21, 6, 16, 2, 1), METAIS["prata"])
    t.camada(retangulo(9, 6, 22, 8) | retangulo(8, 26, 23, 29), METAIS[nivel])
    t.camada(retangulo(10, 9, 21, 25), ["#1e3a5f", "#9fc3d6", "#cfe6f2", "#eef8fd", "#ffffff"])
    chama_livre(t, nivel, 15.5, 24, 13, 9)
    t.camada(retangulo(9, 9, 10, 25) | retangulo(21, 9, 22, 25), METAIS[nivel], contorno=False)
    t.pintar(retangulo(15, 9, 16, 9), "#ffffff")


def seq_farol(t: Tela, nivel: str, degrau: int) -> None:
    for i, a in enumerate((-1, 1)):
        t.pintar(poligono([(16, 7), (16 + a * 15, 2), (16 + a * 15, 12)]), "#fff3b0")
    t.camada(poligono([(12, 12), (20, 12), (22, 28), (10, 28)]), ["#2a0d0d", "#f2f2f2", "#ffffff", "#ffffff", "#ffffff"])
    for y in (15, 21):
        t.pintar(poligono([(11.6, y), (20.4, y), (20.9, y + 3), (11.1, y + 3)]), "#d33a3a")
    t.camada(retangulo(11, 5, 21, 11), METAIS[nivel])
    t.pintar(retangulo(13, 7, 19, 10), CHAMAS[nivel][2])
    t.camada(poligono([(11, 5), (16, 1), (21, 5)]), METAIS[nivel])
    t.camada(retangulo(6, 28, 26, 30), PEDRA)


def seq_cometa(t: Tela, nivel: str, degrau: int) -> None:
    disco(t, NOITE)
    externa, meio, nucleo = CHAMAS[nivel]
    t.pintar(linha(6, 26, 18, 14, 4.5), externa)
    t.pintar(linha(9, 23, 19, 13, 2.8), meio)
    t.pintar(linha(12, 20, 19.5, 12.5, 1.4), nucleo)
    t.camada(circulo(20.5, 11.5, 4.2), METAIS[nivel])
    t.brilho(19, 10)
    for (x, y) in ((8, 8), (25, 22), (12, 4)):
        t.brilho(x, y, "#fff4cf")


def seq_vulcao(t: Tela, nivel: str, degrau: int) -> None:
    t.camada(poligono([(2, 29), (12, 13), (20, 13), (30, 29)]), PEDRA)
    t.pintar(poligono([(13, 13), (19, 13), (21, 20), (18, 18), (16, 24), (14, 19), (11.5, 21)]), "#e2491d")
    t.pintar(poligono([(14.5, 13), (17.5, 13), (17, 17), (16, 20), (15, 17)]), "#fde68a")
    chama_livre(t, nivel, 16, 13, 11, 12)
    for (x, y, c) in ((7, 6, "#fb923c"), (25, 5, "#fb923c"), (9, 3, "#fde68a")):
        t.camada(circulo(x, y, 1.4), LAVA)


def seq_orbe(t: Tela, nivel: str, degrau: int) -> None:
    t.camada(poligono([(9, 27), (23, 27), (21, 23), (11, 23)]) | retangulo(7, 27, 25, 30), METAIS["ouro"])
    t.camada(circulo(16, 14, 10), ["#04241f", "#0d5247", "#1a6e60", "#23907a", "#5cc9ad"])
    chama_livre(t, nivel, 16, 21, 13, 11)
    t.pintar(circulo(16, 14, 10) - circulo(16, 14, 9.2), "#d2fbef")
    t.brilho(11, 9, "#ffffff")


def seq_alada(t: Tela, nivel: str, degrau: int) -> None:
    asa = poligono([(13, 17), (1, 8), (3, 13), (0, 15), (4, 19), (2, 22), (9, 23), (13, 21)])
    t.camada(asa, METAIS[nivel])
    t.camada({(N - 1 - x, y) for (x, y) in asa}, METAIS[nivel])
    for y in (13, 17, 20):
        t.pintar(linha(4, y, 11, y + 1, 0.5), METAIS[nivel][1])
        t.pintar(linha(27, y, 20, y + 1, 0.5), METAIS[nivel][1])
    chama_livre(t, nivel, 16, 28, 24, 14)
    t.camada(poligono([(10, 5), (12, 1), (14, 4), (16, 0), (18, 4), (20, 1), (22, 5)]), METAIS["ouro"])


# ---- mestres de tema: escudo hexagonal na cor do tema, com o símbolo da área ----
def moldura_tema(t: Tela, cor: str) -> None:
    escura = _hex(misturar(hexa(cor), hexa("#000000"), 0.5))
    clara = _hex(misturar(hexa(cor), hexa("#ffffff"), 0.35))
    hexagono = poligono([(16, 1), (29, 8.5), (29, 23.5), (16, 31), (3, 23.5), (3, 8.5)])
    t.camada(hexagono, METAIS["ouro"])
    t.camada(poligono([(16, 4), (26.5, 10), (26.5, 22), (16, 28), (5.5, 22), (5.5, 10)]), [escura, escura, cor, clara, clara], contorno=False)


def osso_h(cx: float, cy: float, comp: float, esp: float) -> set[tuple[int, int]]:
    a, b = cx - comp / 2, cx + comp / 2
    return linha(a, cy, b, cy, esp) | circulo(a, cy - esp * .55, esp * .62) | circulo(a, cy + esp * .55, esp * .62) | circulo(b, cy - esp * .55, esp * .62) | circulo(b, cy + esp * .55, esp * .62)


def icone_coluna(t: Tela) -> None:
    for i, (x, y) in enumerate(((12, 7), (11, 12), (11, 17), (12, 22))):
        t.camada(retangulo(x, y, x + 6, y + 3), OSSO)
        t.camada(poligono([(x + 6, y + 1), (x + 12, y + 2.5), (x + 11, y + 4), (x + 6, y + 3)]), OSSO)


def icone_livro(t: Tela) -> None:
    t.camada(poligono([(5, 10), (16, 12), (16, 25), (5, 23)]), ["#3d2804", "#e9dfc6", "#fbf6ea", "#ffffff", "#ffffff"])
    t.camada(poligono([(27, 10), (16, 12), (16, 25), (27, 23)]), ["#3d2804", "#d9cdb0", "#f2e8d0", "#fbf6ea", "#ffffff"])
    for y in (14, 17, 20):
        t.pintar(linha(7, y, 14, y + 1, 0.5), "#9c7a45")
        t.pintar(linha(18, y + 1, 25, y, 0.5), "#9c7a45")
    t.camada(osso_h(16, 7, 8, 1.6), OSSO)


def icone_joelho(t: Tela) -> None:
    femur = retangulo(13, 3, 18, 10) | circulo(12.5, 13, 3.6) | circulo(19, 13, 3.6)
    t.camada(femur, OSSO)
    t.camada(retangulo(9, 18, 23, 21) | poligono([(11, 21), (21, 21), (18.5, 25), (18.5, 29), (13, 29), (13, 25)]), OSSO)
    t.camada(circulo(24, 13, 2.4), OSSO)
    t.pintar(retangulo(15, 11, 16, 15), "#b9a98a")


def icone_mao(t: Tela) -> None:
    palma = retangulo(10, 15, 21, 26)
    dedos = retangulo(10, 7, 12, 15) | retangulo(13, 5, 15, 15) | retangulo(16, 6, 18, 15) | retangulo(19, 8, 21, 15)
    polegar = linha(10, 22, 6, 15, 2.6)
    t.camada(palma | dedos | polegar, PELE)
    for x in (13, 16, 19):
        t.pintar(retangulo(x, 9, x, 14), PELE[1])


def icone_braco(t: Tela) -> None:
    escapula = poligono([(5, 4), (12, 6), (11, 12), (13, 18), (11, 26), (6, 22)])
    t.camada(escapula, OSSO)
    t.camada(linha(18, 17, 24, 28, 4.4) | circulo(24.5, 28.5, 2.6), OSSO)
    t.camada(circulo(16.5, 14.5, 5.2), OSSO)
    t.camada(poligono([(10, 7), (17, 5), (21, 7), (17, 8)]), OSSO)
    t.pintar(linha(11.6, 10, 11.6, 19, 0.6), "#b9a98a")


def icone_trabecular(t: Tela) -> None:
    t.camada(circulo(16, 16, 10), OSSO)
    t.pintar(circulo(16, 16, 7.5), "#d9c9a5")
    for (x, y) in ((13, 13), (18, 12), (20, 17), (15, 18), (11, 18), (17, 21), (14, 9), (21, 13)):
        t.pintar(circulo(x, y, 1.3), "#8a6b3c")


def icone_pe(t: Tela) -> None:
    pe = retangulo(9, 5, 15, 16) | circulo(11, 22, 4.5) | poligono([(8, 16), (15, 14), (25, 21), (26.5, 25.5), (11, 26.5)])
    t.camada(pe, PELE)
    for (x, y) in ((25, 21.5), (22.5, 20), (20, 19), (17.5, 18)):
        t.camada(circulo(x, y - 0.5, 1.4), PELE, contorno=False)
    t.pintar(linha(12, 20, 18, 21, 0.5), PELE[1])


def icone_urso(t: Tela) -> None:
    marrom = ["#3a2010", "#7a4a26", "#a8693c", "#c98d5c", "#ecc39c"]
    t.camada(circulo(16, 21, 7.5), marrom)
    t.camada(circulo(16, 11, 6.5) | circulo(10.5, 6, 2.6) | circulo(21.5, 6, 2.6), marrom)
    t.pintar(circulo(16, 13, 2.6), "#ecc39c")
    t.pintar(retangulo(13, 9, 13, 10) | retangulo(19, 9, 19, 10) | retangulo(15, 12, 17, 12), "#1c1917")
    t.pintar(circulo(16, 22, 3.6), "#ecc39c")


def icone_femur(t: Tela) -> None:
    t.camada(linha(17, 13, 22, 29, 3.6), OSSO)
    t.camada(linha(17, 13, 11, 9, 3), OSSO)
    t.camada(circulo(10, 8, 4), OSSO)
    t.camada(circulo(20.5, 12, 2.6), OSSO)
    t.pintar(circulo(9, 7, 6) - circulo(10, 8, 5), "#c9952f")


def icone_fratura(t: Tela) -> None:
    def ponta(x: float, y: float) -> set[tuple[int, int]]:
        return circulo(x - 1.6, y - 1.6, 2.2) | circulo(x + 1.6, y + 1.6, 2.2)
    a = linha(8, 24, 15, 17, 3.4) | ponta(7, 25)
    b = linha(17.5, 14.5, 24, 8, 3.4) | ponta(25, 7)
    t.camada(a, OSSO)
    t.camada(b, OSSO)
    t.pintar(linha(14.2, 15.2, 16.2, 17.8, 0.8) | linha(16.2, 13.2, 18.2, 15.8, 0.8), "#4a3f2c")
    t.pintar(poligono([(19, 18), (23, 18.5), (20, 21), (24, 23), (18.5, 22), (21, 20)]), "#f4cf7c")


def icone_celula(t: Tela) -> None:
    t.camada(poligono([(16, 5), (24, 8), (27, 16), (23, 25), (14, 27), (6, 21), (6, 11)]), ["#2a0a3d", "#c4a5e8", "#e3d3f7", "#f3ebfc", "#ffffff"])
    t.camada(circulo(15, 16, 5), ROXO)
    t.pintar(circulo(14, 15, 1.6), "#f3e8ff")
    for (x, y) in ((22, 12), (21, 21), (9, 13), (11, 22)):
        t.pintar(circulo(x, y, 1), "#9333ea")


ICONES_TEMA = {
    "coluna": ("#2b5fa8", icone_coluna), "conceitos-basicos": ("#14655e", icone_livro), "joelho": ("#1f7a4d", icone_joelho),
    "mao": ("#c9952f", icone_mao), "ombro-cotovelo": ("#d06a1f", icone_braco), "osteometabolicas": ("#4b5563", icone_trabecular),
    "pe-tornozelo": ("#3a6ea5", icone_pe), "pediatria": ("#c2417a", icone_urso), "quadril": ("#7b3fa0", icone_femur),
    "trauma": ("#b3423a", icone_fratura), "tumores": ("#5b21b6", icone_celula),
}


def mestre_tema(id_: str):
    cor, icone = ICONES_TEMA[id_.replace("mestre-", "")]
    def desenho(t: Tela, nivel: str, degrau: int) -> None:
        moldura_tema(t, cor)
        icone(t)
    return desenho


# ---- redenção: curativo, calo ósseo, coração costurado, pena em chamas, fênix ----
def red_curativo(t: Tela, nivel: str, degrau: int) -> None:
    faixa = poligono([(4, 21), (21, 4), (28, 11), (11, 28)])
    t.camada(faixa, ["#5a3a22", "#c98d5c", "#e8b48a", "#f5d2b3", "#fff1e3"])
    t.camada(poligono([(11, 14), (14, 11), (21, 18), (18, 21)]), ["#7a5a3a", "#efe6d8", "#fbf6ea", "#ffffff", "#ffffff"], contorno=False)
    for (x, y) in ((8, 20), (10, 22), (22, 9), (24, 11), (20, 7), (6, 18)):
        t.ponto(x, y, hexa("#a8653b"))
    t.camada(poligono([(2, 2), (5, 1), (7, 4), (4, 6)]), METAIS[nivel])


def red_calo(t: Tela, nivel: str, degrau: int) -> None:
    def ponta(x: float, y: float) -> set[tuple[int, int]]:
        return circulo(x - 1.8, y - 1.8, 2.5) | circulo(x + 1.8, y + 1.8, 2.5)
    t.camada(linha(8, 24, 24, 8, 4.2) | ponta(6.5, 25.5) | ponta(25.5, 6.5), OSSO)
    t.camada(circulo(16, 16, 4.8), ["#4a3f2c", "#c9b88f", "#ddd0ae", "#f0e7cf", "#ffffff"])
    t.pintar(linha(13.5, 17.5, 18.5, 14.5, 0.6), "#9c8a64")
    t.camada(poligono([(24, 21), (26, 25), (30, 26), (26, 27.5), (24, 31), (22.5, 27.5), (19, 26), (22.5, 25)]), METAIS[nivel], contorno=False)


def red_costurado(t: Tela, nivel: str, degrau: int) -> None:
    t.camada(circulo(11, 12, 6.5) | circulo(21, 12, 6.5) | poligono([(4.8, 14), (27.2, 14), (16, 28)]), VERMELHO)
    t.pintar(linha(16, 8, 14, 13, 0.7) | linha(14, 13, 18, 18, 0.7) | linha(18, 18, 15, 24, 0.7), "#4c0d0d")
    for (x, y) in ((13, 10), (17, 11), (13, 15), (19, 16), (13, 20), (17, 22)):
        t.pintar(linha(x, y, x + 2, y, 0.5), "#ffd2c9")
    t.brilho(9, 9, "#ffd2c9")
    t.camada(poligono([(13, 1), (19, 1), (16, 5)]), METAIS[nivel])


def red_pena(t: Tela, nivel: str, degrau: int) -> None:
    chama_livre(t, "bronze", 16, 30, 16, 20)
    t.camada(poligono([(24, 3), (27, 5), (14, 24), (10, 26), (11, 22)]), ["#04241f", "#0d5247", "#23907a", "#5cc9ad", "#d2fbef"])
    t.pintar(linha(25.5, 4, 11, 25, 0.6), "#d2fbef")
    for i in range(4):
        y = 8 + i * 4
        t.pintar(linha(24 - i * 3, y, 27 - i * 3, y + 3, 0.5), "#5cc9ad")


def red_fenix(t: Tela, nivel: str, degrau: int) -> None:
    fogo = ["#7c1d06", "#dc2626", "#f97316", "#fbbf24", "#fef3c7"]
    asa = poligono([(14, 15), (1, 3), (3, 9), (0, 10), (4, 14), (1, 17), (7, 19), (13, 19)])
    t.camada(asa, fogo)
    t.camada({(N - 1 - x, y) for (x, y) in asa}, fogo)
    t.camada(poligono([(12, 28), (16, 31), (20, 28), (18, 24), (16, 27), (14, 24)]), ["#7c1d06", "#f97316", "#fbbf24", "#fde68a", "#fef3c7"])
    t.camada(circulo(16, 17, 4.5) | poligono([(12, 18), (20, 18), (16, 26)]), ["#4c0d0d", "#b91c1c", "#ef4444", "#fca5a5", "#fee2e2"])
    t.camada(circulo(16, 10, 3.2), ["#4c0d0d", "#b91c1c", "#ef4444", "#fca5a5", "#fee2e2"])
    t.pintar(poligono([(18.5, 10), (21.5, 11), (18.5, 12)]), "#fbbf24")
    t.ponto(17, 9, hexa("#1c1917"))
    t.camada(poligono([(14, 6), (15, 3), (16, 6), (17, 2), (18, 6)]), ["#7c1d06", "#f97316", "#fbbf24", "#fde68a", "#fef3c7"], contorno=False)


# ---- alvo com mais flechas a cada degrau ----
def alvo_flechas(t: Tela, nivel: str, degrau: int) -> None:
    t.camada(circulo(14, 18, 12.5), METAIS[nivel])
    t.camada(circulo(14, 18, 10), VERMELHO, contorno=False)
    t.pintar(circulo(14, 18, 7.4), "#fff8e6")
    t.pintar(circulo(14, 18, 4.9), "#d33a3a")
    t.pintar(circulo(14, 18, 2.4), "#fff8e6")
    pontas = [(29, 3), (21, 1), (31, 11), (26, 0)][: degrau + 1]
    for i, (x, y) in enumerate(pontas):
        cx, cy = 14 + (i % 2) * 1.2, 18 - (i // 2) * 1.2
        t.camada(linha(cx, cy, x, y, 1.3), MADEIRA)
        t.camada(poligono([(x - 2, y), (x + 1, y - 1), (x, y + 2)]), ["#4c0d0d", "#b3423a", "#d33a3a", "#f07a6a", "#ffd2c9"])


# ---- especialistas por prova ----
def esp_diploma(t: Tela, nivel: str, degrau: int) -> None:
    t.camada(retangulo(5, 8, 27, 22), PERGAMINHO)
    t.camada(retangulo(3, 6, 6, 24) | retangulo(26, 6, 29, 24), PERGAMINHO)
    for y in (11, 14, 17):
        t.pintar(linha(9, y, 23, y, 0.5), "#9c7a45")
    t.camada(poligono([(19, 21), (17, 30), (20, 28), (22, 31), (23, 21)]), VERMELHO)
    t.camada(circulo(21, 20, 3.6), METAIS["ouro"])


def esp_capelo(t: Tela, nivel: str, degrau: int) -> None:
    preto = ["#05080a", "#1f2a30", "#2f3d44", "#43555e", "#6b818b"]
    t.camada(poligono([(16, 6), (30, 12), (16, 18), (2, 12)]), preto)
    t.camada(poligono([(8, 15), (24, 15), (24, 22), (16, 25), (8, 22)]), preto)
    t.camada(linha(27, 13, 27, 23, 0.8), METAIS["ouro"])
    t.camada(circulo(27, 24.5, 1.8), METAIS["ouro"])
    t.pintar(circulo(16, 12, 1.2), hexa_str("#c9952f"))


def esp_luva(t: Tela, nivel: str, degrau: int) -> None:
    palma = retangulo(10, 14, 21, 24) | retangulo(11, 24, 20, 30)
    dedos = retangulo(10, 6, 12, 14) | retangulo(13, 4, 15, 14) | retangulo(16, 5, 18, 14) | retangulo(19, 7, 21, 14)
    t.camada(palma | dedos | linha(10, 21, 6, 14, 2.6), AZUL)
    t.camada(poligono([(24, 2), (26, 3), (21, 16), (19.5, 15.5)]), METAIS["prata"])
    t.pintar(retangulo(11, 26, 20, 26), "#93c5fd")


def esp_parafusos(t: Tela, nivel: str, degrau: int) -> None:
    for i, y in enumerate((5, 13, 21)):
        t.camada(retangulo(8, y, 14, y + 5), OSSO)
    t.camada(retangulo(17, 3, 19, 29), METAIS["prata"])
    for y in (7, 15, 23):
        t.camada(retangulo(11, y, 23, y + 1), METAIS[nivel])
        t.camada(circulo(23.5, y + 0.5, 2.2), METAIS[nivel])
        for x in (12, 14, 16):
            t.ponto(x, y + 2, hexa("#5f6d72"))


def esp_prancheta(t: Tela, nivel: str, degrau: int) -> None:
    t.camada(retangulo(6, 5, 26, 30), MADEIRA)
    t.camada(retangulo(9, 9, 23, 27), ["#5f6d72", "#e8ecee", "#ffffff", "#ffffff", "#ffffff"])
    t.camada(retangulo(12, 3, 20, 7), METAIS[nivel])
    for i, y in enumerate((12, 17, 22)):
        t.pintar(linha(10.5, y + 1, 12, y + 2.5, 0.7) | linha(12, y + 2.5, 14.5, y - .5, 0.7), "#1f7a4d")
        t.pintar(linha(16, y + 1, 21, y + 1, 0.5), "#9eacb1")


def esp_ombro(t: Tela, nivel: str, degrau: int) -> None:
    fio_a, fio_b = "#2b5fa8", "#1f7a4d"
    for i in range(10):
        y = 4 + i * 1.4
        t.pintar(circulo(9 + math.sin(i * 0.9) * 3, y, 0.8), fio_a)
        t.pintar(circulo(23 + math.sin(i * 0.9 + 2) * 3, y, 0.8), fio_b)
    t.camada(circulo(16, 15, 3.4) - circulo(16, 15, 1.6), METAIS["prata"])
    t.camada(poligono([(13, 18), (19, 18), (18.5, 26), (16, 30), (13.5, 26)]), METAIS[nivel])
    for y in (20, 22.5, 25):
        t.pintar(linha(12.5, y, 19.5, y - 1, 0.6), METAIS[nivel][1])
    t.pintar(linha(10, 17, 15, 15, 0.7), fio_a)
    t.pintar(linha(22, 17, 17, 15, 0.7), fio_b)


def esp_protese(t: Tela, nivel: str, degrau: int) -> None:
    taca = circulo(13, 11, 9.5) - circulo(13, 11, 7) - retangulo(0, 12, 31, 31)
    t.camada(taca, METAIS["ouro"])
    t.camada(circulo(13, 11, 6), ["#3a3a3a", "#c7ccd1", "#e5e8eb", "#f7f8f9", "#ffffff"])
    t.camada(linha(15.5, 15, 20.5, 19, 2.6), METAIS["prata"])
    t.camada(poligono([(18, 17.5), (25, 18), (23.5, 23), (21.5, 30), (19.5, 30), (19, 22)]), METAIS[nivel])
    t.brilho(11, 9)


# ---- aproveitamento: medidor com o número ----
DIGITOS = {
    "0": ["111", "101", "101", "101", "111"], "6": ["111", "100", "111", "101", "111"], "7": ["111", "001", "010", "010", "010"],
    "8": ["111", "101", "111", "101", "111"], "9": ["111", "101", "111", "001", "111"], "%": ["101", "001", "010", "100", "101"],
}


def texto_pixel(t: Tela, texto: str, x: int, y: int, cor: str, escala: int = 1) -> None:
    for i, ch in enumerate(texto):
        for ly, linha_ in enumerate(DIGITOS[ch]):
            for lx, b in enumerate(linha_):
                if b == "1":
                    t.pintar(retangulo(x + (i * 4 + lx) * escala, y + ly * escala, x + (i * 4 + lx) * escala + escala - 1, y + ly * escala + escala - 1), cor)


def aproveitamento(t: Tela, nivel: str, degrau: int) -> None:
    t.camada(circulo(16, 16, 14), METAIS[nivel])
    t.camada(circulo(16, 16, 11.5), ["#0b3a35", "#0b3a35", "#123f3a", "#14655e", "#2b9583"], contorno=False)
    pct = (60, 70, 80, 90)[degrau]
    for i in range(9):
        a = math.pi * (1 + i / 8)
        cor = "#b3423a" if i < 3 else "#c9952f" if i < 6 else "#5cc98a"
        t.pintar(linha(16 + math.cos(a) * 9, 17 + math.sin(a) * 9, 16 + math.cos(a) * 10.6, 17 + math.sin(a) * 10.6, 1), cor)
    a = math.pi * (1 + pct / 100)
    t.pintar(linha(16, 17, 16 + math.cos(a) * 8, 17 + math.sin(a) * 8, 1.2), "#ffffff")
    t.camada(circulo(16, 17, 1.6), METAIS[nivel], contorno=False)
    texto_pixel(t, f"{pct}%", 9, 21, "#ffffff")


# ---- secretas novas ----
def sec_relogio(t: Tela, nivel: str, degrau: int) -> None:
    t.camada(circulo(16, 17, 13), METAIS[nivel])
    t.pintar(circulo(16, 17, 10.5), "#0b1330")
    for i in range(12):
        a = i * math.pi / 6
        t.ponto(round(16 + math.cos(a) * 9), round(17 + math.sin(a) * 9), hexa("#dfe6ff"))
    t.pintar(linha(16, 17, 19.5, 18.8, 1.2), "#f4cf7c")
    t.pintar(linha(16, 17, 23, 13.5, 0.8), "#ffffff")
    t.camada(retangulo(14, 2, 18, 4), METAIS[nivel])


def sec_coruja(t: Tela, nivel: str, degrau: int) -> None:
    disco(t, NOITE)
    t.camada(circulo(24, 7, 3) - circulo(25.5, 6, 2.6), METAIS["ouro"])
    corpo = ["#2a1a0c", "#6b4a2a", "#8f6a43", "#b48b5f", "#e0c49c"]
    t.camada(circulo(16, 19, 7.5) | poligono([(9, 9), (12, 13), (20, 13), (23, 9), (22, 16), (10, 16)]), corpo)
    for x in (13, 19):
        t.pintar(circulo(x, 15, 2.6), "#fef3c7")
        t.pintar(circulo(x, 15, 1.2), "#1c1917")
    t.pintar(poligono([(15, 17), (17, 17), (16, 19.5)]), "#f59e0b")
    t.camada(retangulo(6, 26, 26, 27), MADEIRA)


def sec_virada(t: Tela, nivel: str, degrau: int) -> None:
    t.camada(circulo(16, 16, 13), METAIS[nivel])
    t.pintar(circulo(16, 16, 10.5), "#0b3a35")
    seta = set()
    for i in range(22):
        a = math.radians(200 + i * 13)
        seta |= circulo(16 + math.cos(a) * 6.5, 16 + math.sin(a) * 6.5, 1.3)
    t.pintar(seta, "#5cc98a")
    t.pintar(poligono([(6.5, 10), (12, 11), (8, 16)]), "#5cc98a")
    t.pintar(linha(13, 17, 15, 19, 1) | linha(15, 19, 19.5, 13.5, 1), "#ffffff")


def sec_natal(t: Tela, nivel: str, degrau: int) -> None:
    verde = ["#052e16", "#166534", "#16a34a", "#4ade80", "#dcfce7"]
    t.camada(poligono([(16, 3), (24, 13), (20, 13), (27, 22), (5, 22), (12, 13), (8, 13)]), verde)
    t.camada(retangulo(14, 22, 18, 27), MADEIRA)
    for (x, y, c) in ((13, 11, "#ef4444"), (19, 16, "#fbbf24"), (11, 19, "#3b82f6"), (21, 20, "#ef4444"), (16, 15, "#f4f4f5")):
        t.pintar(circulo(x, y, 1.1), c)
    t.camada(poligono([(16, 0), (17.2, 2.5), (19.5, 2.8), (17.8, 4.4), (18.2, 6.8), (16, 5.6), (13.8, 6.8), (14.2, 4.4), (12.5, 2.8), (14.8, 2.5)]), METAIS["ouro"], contorno=False)


def sec_ano_novo(t: Tela, nivel: str, degrau: int) -> None:
    disco(t, NOITE)
    for (cx, cy, c) in ((11, 11, "#f4cf7c"), (21, 13, "#f472b6"), (15, 21, "#5cc9ad")):
        for i in range(8):
            a = i * math.pi / 4
            t.pintar(linha(cx + math.cos(a) * 1.5, cy + math.sin(a) * 1.5, cx + math.cos(a) * 4.5, cy + math.sin(a) * 4.5, 0.7), c)
        t.ponto(cx, cy, hexa("#ffffff"))
    t.pintar(linha(20, 27, 21, 18, 0.5), "#f472b6")


FORMAS.update({
    "sequencia-7": seq_tocha, "sequencia-14": seq_lampiao, "sequencia-30": seq_farol, "sequencia-60": seq_cometa,
    "sequencia-100": seq_vulcao, "sequencia-200": seq_orbe, "sequencia-365": seq_alada,
    "redencao-10": red_curativo, "redencao-50": red_calo, "redencao-100": red_costurado, "redencao-250": red_pena, "redencao-500": red_fenix,
    "precisao": alvo_flechas,
    "especialista-teot": esp_diploma, "especialista-taro": esp_capelo, "especialista-mao": esp_luva, "especialista-coluna": esp_parafusos,
    "especialista-enare": esp_prancheta, "especialista-tecoc": esp_ombro, "especialista-quadril": esp_protese,
    "aproveitamento": aproveitamento,
    "secreta-3h14": sec_relogio, "secreta-insone": sec_coruja, "secreta-virada": sec_virada, "secreta-natal": sec_natal, "secreta-ano-novo": sec_ano_novo,
})
for _tema in ICONES_TEMA:
    FORMAS[f"mestre-{_tema}"] = mestre_tema(f"mestre-{_tema}")


# ================= Emblemas difíceis (07/10/2026): RPG medieval =================
# Regra do dono do projeto: emblema é sempre pixel art com pegada de RPG medieval
# (armas, armaduras, castelos, grimórios, poções, runas, forja), nunca anatomia desenhada.
COURO = ["#2a0d08", "#5e1d12", "#8a2f1c", "#b4513a", "#e08b6f"]
VIDRO = ["#2f3a3e", "#9fc3d6", "#cfe6f2", "#eef8fd", "#ffffff"]
ELIXIR = ["#7a4a12", "#d97706", "#fbbf24", "#fde68a", "#fffbeb"]
RUNA = {"ouro": "#fde68a", "esmeralda": "#5cf2c8", "lendario": "#e9c8ff", "prata": "#e0f2fe", "bronze": "#fed7aa"}


def elipse(cx: float, cy: float, rx: float, ry: float) -> set[tuple[int, int]]:
    return {(x, y) for y in range(N) for x in range(N) if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1}


def runas(t: Tela, nivel: str, pontos: list[tuple[int, int]]) -> None:
    for (x, y) in pontos:
        t.ponto(x, y, hexa(RUNA[nivel]))


def espada_reforjada(t: Tela, nivel: str, degrau: int) -> None:
    """Pseudartrose: a espada partida e reforjada, presa por cintas de metal."""
    t.camada(linha(11, 21, 26, 6, 2.6), METAIS["prata"])
    t.pintar(linha(12.5, 19, 25, 6.5, 0.5), "#ffffff")
    t.pintar({(15, 16), (16, 15), (16, 16), (17, 16), (14, 17)}, "#232c30")
    cintas = [(18.5, 13.5)] + ([(22.3, 9.7)] if degrau >= 1 else [])
    for (cx, cy) in cintas:
        t.camada(linha(cx - 1.9, cy - 1.9, cx + 1.9, cy + 1.9, 2.4), METAIS[nivel])
        t.ponto(round(cx - 1), round(cy - 1), hexa("#ffffff"))
    t.camada(linha(8.4, 18.4, 13.6, 23.6, 2.2), METAIS[nivel])
    t.camada(linha(10.5, 21.5, 6.5, 25.5, 2.2), MADEIRA)
    t.camada(circulo(5.6, 26.4, 1.9), METAIS[nivel])
    if degrau >= 2:
        runas(t, nivel, [(15, 17), (21, 11), (24, 8)])
    for (x, y) in ((16, 9), (22, 17)):
        t.brilho(x, y, "#fde68a")


def espelho_vidente(t: Tela, nivel: str, degrau: int) -> None:
    """Olho de radiologista: o espelho de vidência, que mostra o que está por dentro."""
    t.camada(poligono([(10, 30), (22, 30), (19, 26), (13, 26)]), MADEIRA)
    t.camada(retangulo(15, 22, 16, 26), METAIS[nivel])
    t.camada(elipse(16, 13, 9.5, 11), METAIS[nivel])
    t.camada(elipse(16, 13, 7, 8.5), ["#0b1f4a", "#14306e", "#1e3f8f", "#3d62c2", "#cfe0ff"], contorno=False)
    olho = elipse(16, 13, 5, 2.6)
    t.pintar(olho, "#e8f1ff")
    t.pintar(circulo(16, 13, 1.9), RUNA[nivel] if nivel != "prata" else "#5cc9ad")
    t.pintar(circulo(16, 13, 0.9), "#0b1f4a")
    t.ponto(12, 8, hexa("#ffffff"))
    gemas = [(16, 2.6)] + ([(7.4, 9), (24.6, 9)] if degrau >= 1 else [])
    for (x, y) in gemas:
        t.camada(circulo(x, y, 1.6), VERMELHO)


def elmo(t: Tela, nivel: str, degrau: int) -> None:
    """Certeza cirúrgica: o elmo do cavaleiro que não treme."""
    if degrau >= 1:
        t.camada(poligono([(17, 7), (20, 1), (25, 1), (27, 4), (22, 5), (19, 9)]), VERMELHO)
    corpo = poligono([(7, 13), (9, 8), (13, 6), (19, 6), (23, 8), (25, 13), (25, 27), (7, 27)])
    t.camada(corpo, METAIS["prata"])
    t.camada(retangulo(15, 6, 16, 27) | retangulo(7, 25, 25, 27), METAIS[nivel], contorno=False)
    t.pintar(retangulo(9, 14, 23, 15), "#141414")
    t.pintar(retangulo(15, 14, 16, 15), "#141414")
    for x in (10, 12, 19, 21):
        t.pintar(retangulo(x, 19, x, 20), "#232c30")
    if degrau >= 2:
        for lado in (-1, 1):
            asa = poligono([(16 + lado * 9, 12), (16 + lado * 15, 6), (16 + lado * 14, 11), (16 + lado * 15.5, 14), (16 + lado * 10, 18)])
            t.camada(asa, METAIS[nivel])
    t.brilho(11, 10)


def castelo(t: Tela, nivel: str, degrau: int) -> None:
    """Provas vencidas: o castelo conquistado, com a bandeira no alto."""
    def torre(x0: int, x1: int, y0: int) -> set[tuple[int, int]]:
        corpo = retangulo(x0, y0, x1, 28)
        ameias = {(x, y) for x in range(x0, x1 + 1) for y in range(y0 - 2, y0) if (x - x0) % 3 != 2}
        return corpo | ameias
    if degrau >= 1:
        t.camada(torre(3, 9, 16), PEDRA)
        t.camada(torre(22, 28, 16), PEDRA)
    t.camada(torre(10, 21, 11), PEDRA)
    t.camada(poligono([(13, 28.5), (13, 23), (15.5, 20.5), (18, 23), (18, 28.5)]), MADEIRA)
    for (x, y) in ((12, 14), (19, 14)) + (((6, 19), (25, 19)) if degrau >= 1 else ()):
        t.pintar(retangulo(x, y, x, y + 2), "#1c1917")
    t.camada(linha(15.5, 9, 15.5, 2, 0.8), METAIS["prata"])
    bandeira = poligono([(16.5, 1.5), (25, 3.5), (16.5, 6.5)])
    cor = VERMELHO if degrau < 2 else METAIS["ouro"]
    t.camada(bandeira, cor)
    t.camada(retangulo(10, 26, 21, 26), METAIS[nivel], contorno=False)


def grimorio(t: Tela, nivel: str, degrau: int) -> None:
    """Generalista: o grimório que reúne todos os assuntos."""
    t.camada(retangulo(24, 6, 26, 26), PERGAMINHO)
    capa = retangulo(7, 4, 24, 27)
    t.camada(capa, COURO)
    t.camada(retangulo(5, 4, 7, 27), ["#1a0805", "#3d130b", "#5e1d12", "#7a2a18", "#a14a33"])
    for (x, y) in ((8, 5), (22, 5), (8, 25), (22, 25)):
        t.camada(retangulo(x, y, x + 1, y + 1), METAIS[nivel], contorno=False)
    t.camada(retangulo(23, 13, 27, 17), METAIS[nivel])
    t.camada(circulo(15.5, 15.5, 4.4), METAIS[nivel])
    joia = {"ouro": VERMELHO, "esmeralda": METAIS["esmeralda"], "lendario": ROXO}.get(nivel, AZUL)
    t.camada(circulo(15.5, 15.5, 2.6), joia, contorno=False)
    t.ponto(14, 14, hexa("#ffffff"))
    if degrau >= 1:
        runas(t, nivel, [(10, 9), (12, 8), (19, 9), (21, 8), (10, 22), (21, 22)])
    if degrau >= 2:
        runas(t, nivel, [(15, 8), (16, 8), (15, 23), (16, 23), (11, 15), (20, 15)])


def elixir(t: Tela, nivel: str, degrau: int) -> None:
    """Hora de ouro: o elixir dourado que cura antes que a hora acabe."""
    def frasco(cx: float, cy: float, r: float, gargalo: float) -> None:
        t.camada(circulo(cx, cy, r) | retangulo(round(cx - gargalo), round(cy - r - 4), round(cx + gargalo) - 1, round(cy - r + 1)), VIDRO)
        liquido = circulo(cx, cy, r - 1.5) & {(x, y) for y in range(N) for x in range(N) if y >= cy - r * 0.25}
        t.camada(liquido, ELIXIR, contorno=False)
        t.camada(retangulo(round(cx - gargalo) - 1, round(cy - r - 5), round(cx + gargalo), round(cy - r - 4)), METAIS[nivel])
        t.camada(retangulo(round(cx - gargalo), round(cy - r - 8), round(cx + gargalo) - 1, round(cy - r - 6)), MADEIRA)
    if degrau >= 1:
        frasco(6, 25, 4, 1)
    if degrau >= 2:
        frasco(26, 25, 4, 1)
    frasco(16, 19, 8.5, 2)
    t.brilho(12, 16, "#ffffff")
    for (x, y) in ((15, 23), (18, 20)):
        t.ponto(x, y, hexa("#fffbeb"))


def dado(t: Tela, nivel: str, degrau: int) -> None:
    """Chute de mestre: o dado da sorte."""
    topo = poligono([(16, 3), (28, 9.5), (16, 16), (4, 9.5)])
    esq = poligono([(4, 9.5), (16, 16), (16, 29), (4, 22.5)])
    dir_ = poligono([(16, 16), (28, 9.5), (28, 22.5), (16, 29)])
    t.camada(topo | esq | dir_, OSSO)
    t.pintar(topo, "#fbf6ea")
    t.pintar(esq, "#e9dfc6")
    t.pintar(dir_, "#c9b996")
    t.pintar(linha(4.5, 9.8, 15.8, 16, 0.4) | linha(16, 16, 27.5, 9.8, 0.4) | linha(16, 16.5, 16, 28.5, 0.4), "#4a3f2c")
    t.pintar(retangulo(15, 9, 16, 10), "#b3423a")
    for (x, y) in ((7, 14), (12, 21)):
        t.pintar(retangulo(x, y, x + 1, y + 1), "#1c1917")
    for (x, y) in ((19, 15), (21, 19), (24, 23)):
        t.pintar(retangulo(x, y, x + 1, y + 1), "#1c1917")
    t.brilho(27, 27, "#fde68a")


def triangulo_runico(t: Tela, nivel: str, degrau: int) -> None:
    """Tríade terrível: três gemas presas num triângulo de runas."""
    disco(t, ["#120a1f", "#1f1235", "#2c1a4a", "#3d2766", "#6b4fa0"])
    externo = poligono([(16, 3.5), (28.5, 25.5), (3.5, 25.5)])
    interno = poligono([(16, 9), (23.8, 22.8), (8.2, 22.8)])
    t.camada(externo - interno, METAIS[nivel])
    t.pintar(interno, "#2c1a4a")
    for (x, y, c) in ((16, 5.5, VERMELHO), (26, 24, METAIS["esmeralda"]), (6, 24, AZUL)):
        t.camada(circulo(x, y, 2.3), c)
        t.ponto(round(x - 1), round(y - 1), hexa("#ffffff"))
    runas(t, nivel, [(16, y) for y in range(13, 21)] + [(14, 13), (15, 14), (18, 13), (17, 14)])


def vela_vigilia(t: Tela, nivel: str, degrau: int) -> None:
    """Véspera: a vela da vigília na noite antes da batalha."""
    disco(t, NOITE)
    t.camada(elipse(16, 26, 9, 2.6) | retangulo(14, 21, 17, 25), METAIS[nivel])
    t.camada(retangulo(13, 11, 18, 21), ["#6b6355", "#d8d0bf", "#f2ecdf", "#fbf8f1", "#ffffff"])
    t.pintar(retangulo(13, 11, 14, 13), "#fbf8f1")
    t.pintar(linha(15.5, 10, 15.5, 11, 0.4), "#1c1917")
    chama_livre(t, "ouro", 15.5, 10, 7, 5)
    for (x, y) in ((6, 9), (25, 8), (24, 16)):
        t.brilho(x, y, "#fff4cf")


def bigorna(t: Tela, nivel: str, degrau: int) -> None:
    """Lei de Wolff: a bigorna e o martelo; o osso se molda à carga."""
    forma = poligono([(3, 13), (9, 12), (27, 12), (27, 16), (22, 17), (20, 20), (20, 23), (24, 27), (8, 27), (12, 23), (12, 20), (10, 17), (6, 16)])
    t.camada(forma, ["#0f1214", "#2d3439", "#4a555c", "#78858c", "#c7d0d4"])
    t.camada(retangulo(9, 26, 23, 28), METAIS[nivel])
    t.camada(linha(19, 10, 27, 2, 1.8), MADEIRA)
    ux, uy = 0.707, 0.707
    t.camada(poligono([(13.5, 4.5), (17.8, 0.2), (22.8, 5.2), (18.5, 9.5)]), METAIS["prata"])
    for (x, y) in ((9, 9), (12, 7), (7, 6), (14, 10)):
        t.ponto(x, y, hexa("#fbbf24"))
    t.brilho(10, 8, "#fde68a")


FORMAS.update({
    "pseudartrose": espada_reforjada, "imagem": espelho_vidente, "certeza": elmo, "provas": castelo,
    "assuntos": grimorio, "horaDeOuro": elixir,
    "secreta-chute": dado, "secreta-triade": triangulo_runico, "secreta-vespera": vela_vigilia, "secreta-wolff": bigorna,
})


# ---- Lote 2 (07/10/2026): mais emblemas difíceis, mesmo estilo medieval ----
TECIDO_VERMELHO = ["#3b0a0a", "#7f1d1d", "#b91c1c", "#ef4444", "#fecaca"]
TECIDO_AZUL = ["#0b1a3d", "#1e3a8a", "#2b5fa8", "#60a5fa", "#dbeafe"]
FOGO = ["#3b0a05", "#c2410c", "#f97316", "#fdba74", "#fff7ed"]


def balanca(t: Tela, nivel: str, degrau: int) -> None:
    """Calibragem: a balança que não pende para o chute."""
    t.camada(retangulo(15, 6, 16, 26), METAIS[nivel])
    t.camada(poligono([(9, 29), (23, 29), (19, 25), (13, 25)]), MADEIRA)
    t.camada(linha(5, 9, 27, 9, 1.6), METAIS[nivel])
    t.camada(circulo(15.5, 5, 1.8), METAIS[nivel])
    for cx in (7, 25):
        t.pintar(linha(cx, 9.5, cx - 4, 17, 0.4) | linha(cx, 9.5, cx + 4, 17, 0.4), "#3d2804")
        t.camada(poligono([(cx - 5, 17), (cx + 5, 17), (cx + 3.5, 20), (cx - 3.5, 20)]), METAIS[nivel])
    gemas = [(15.5, 13)] + ([(15.5, 18)] if degrau >= 1 else []) + ([(15.5, 22)] if degrau >= 2 else [])
    for (x, y) in gemas:
        t.camada(circulo(x, y, 1.5), VERMELHO, contorno=False)


def escudo_errante(t: Tela, nivel: str, degrau: int) -> None:
    """Contra a corrente: o escudo do cavaleiro errante, com a lança contra o vento."""
    t.camada(linha(3, 29, 27, 3, 1.6), MADEIRA)
    t.camada(poligono([(26, 2), (30, 1), (29, 5)]), METAIS["prata"])
    forma = poligono([(8, 7), (24, 7), (24, 16), (16, 29), (8, 16)])
    t.camada(forma, METAIS[nivel])
    campo = poligono([(10, 9), (22, 9), (22, 15.5), (16, 26), (10, 15.5)])
    t.camada(campo, TECIDO_AZUL, contorno=False)
    t.pintar(linha(10.5, 19, 16, 13, 1.6) | linha(16, 13, 21.5, 19, 1.6), METAIS[nivel][3])
    for i in range(degrau + 1):
        t.ponto(13 + i * 3, 11, hexa("#ffffff"))


def tavola(t: Tela, nivel: str, degrau: int) -> None:
    """Ortopedista completo: a Távola Redonda, um lugar para cada tema."""
    t.camada(circulo(16, 16, 10.5), MADEIRA)
    t.camada(circulo(16, 16, 7), ["#3a2210", "#6b4220", "#8a5a30", "#b07a45", "#d9a877"], contorno=False)
    t.camada(circulo(16, 16, 2.4), METAIS[nivel])
    acesos = (4, 8, 11)[min(degrau, 2)]
    for i in range(11):
        a = -math.pi / 2 + i * 2 * math.pi / 11
        x, y = 16 + math.cos(a) * 13, 16 + math.sin(a) * 13
        t.camada(circulo(x, y, 1.7), METAIS[nivel] if i < acesos else PEDRA)


def edital(t: Tela, nivel: str, degrau: int) -> None:
    """Nota de corte: o edital selado com lacre."""
    t.camada(retangulo(7, 5, 24, 27), PERGAMINHO)
    t.camada(retangulo(5, 3, 26, 6) | retangulo(5, 26, 26, 29), PERGAMINHO)
    for y in (10, 13, 16, 19):
        t.pintar(linha(10, y, 21, y, 0.5), "#9c7a45")
    selos = [(20, 24)] + ([(12, 24)] if degrau >= 1 else []) + ([(16, 22)] if degrau >= 2 else [])
    for (x, y) in selos:
        t.camada(poligono([(x - 1.5, y + 2), (x - 3, y + 6), (x, y + 4)]) | poligono([(x + 1.5, y + 2), (x + 3, y + 6), (x, y + 4)]), TECIDO_VERMELHO)
        t.camada(circulo(x, y, 2.6), VERMELHO)
        t.camada(circulo(x, y, 1.2), METAIS[nivel], contorno=False)


def escadaria(t: Tela, nivel: str, degrau: int) -> None:
    """Curva de aprendizado: a escadaria até a torre."""
    degraus = retangulo(3, 25, 9, 29) | retangulo(9, 21, 15, 29) | retangulo(15, 17, 21, 29) | retangulo(21, 13, 28, 29)
    t.camada(degraus, PEDRA)
    t.camada(linha(25, 13, 25, 3, 0.8), METAIS["prata"])
    t.camada(poligono([(25.5, 3), (31, 5), (25.5, 7.5)]), VERMELHO if degrau < 2 else METAIS["ouro"])
    t.camada(retangulo(21, 12, 28, 13), METAIS[nivel], contorno=False)
    for i in range(degrau + 1):
        t.brilho(6 + i * 6, 22 - i * 4, "#fde68a")


def amuleto(t: Tela, nivel: str, degrau: int) -> None:
    """Run sem dano: o amuleto de proteção que não deixa o golpe passar."""
    corrente = set()
    for k in range(26):
        ang = math.radians(k * 360 / 26)
        corrente |= circulo(16 + math.cos(ang) * 9, 10.5 + math.sin(ang) * 7.5, 0.75)
    t.camada(corrente, METAIS[nivel], contorno=False)
    t.camada(circulo(16, 21, 8), METAIS[nivel])
    t.camada(circulo(16, 21, 5.4), ROXO if nivel == "lendario" else METAIS["esmeralda"] if nivel == "esmeralda" else VERMELHO, contorno=False)
    t.camada(estrela_forma(16, 21, 3.4, 1.4), ["#ffffff", "#ffffff", "#fff4cf", "#ffffff", "#ffffff"], contorno=False)
    if degrau >= 1:
        for a in range(4):
            ang = math.pi / 4 + a * math.pi / 2
            t.camada(circulo(16 + math.cos(ang) * 8.5, 21 + math.sin(ang) * 8.5, 1.3), METAIS["prata"])
    t.brilho(12, 17, "#ffffff")


def estus(t: Tela, nivel: str, degrau: int) -> None:
    """Sem morrer: o frasco de fogo que cura entre uma batalha e outra."""
    t.camada(poligono([(12, 9), (20, 9), (24, 15), (24, 25), (21, 28), (11, 28), (8, 25), (8, 15)]), ["#2a1608", "#5c3415", "#8a5226", "#b47a45", "#d9a877"])
    t.camada(poligono([(11, 13), (21, 13), (22, 16), (22, 24), (20, 26), (12, 26), (10, 24), (10, 16)]), FOGO, contorno=False)
    chama_livre(t, "bronze", 16, 25, 10, 8)
    t.camada(retangulo(13, 5, 18, 9), ["#2a1608", "#5c3415", "#8a5226", "#b47a45", "#d9a877"])
    t.camada(retangulo(12, 8, 19, 9), METAIS[nivel], contorno=False)
    t.brilho(12, 17, "#fff7ed")


def espada_na_pedra(t: Tela, nivel: str, degrau: int) -> None:
    """Chefe TEOT inteiro: a espada cravada na pedra, que só sai para quem venceu a prova inteira."""
    t.camada(poligono([(3, 29), (6, 21), (11, 18), (21, 18), (27, 22), (29, 29)]), PEDRA)
    t.camada(retangulo(15, 6, 16, 19), METAIS["prata"])
    t.camada(retangulo(10, 6, 21, 7), METAIS[nivel])
    t.camada(retangulo(15, 1, 16, 5), MADEIRA)
    t.camada(circulo(15.5, 1, 1.5), METAIS[nivel])
    t.pintar(linha(9, 24, 13, 22, 0.4) | linha(19, 23, 24, 25, 0.4), "#1c1917")
    for (x, y) in ((9, 10), (22, 11), (6, 15)):
        t.brilho(x, y, "#fde68a")


def anel_runico(t: Tela, nivel: str, degrau: int) -> None:
    """New Game+: o anel que recomeça a jornada mais forte."""
    aro = circulo(16, 19, 10) - circulo(16, 19, 6.5)
    t.camada(aro, METAIS[nivel])
    t.camada(poligono([(11, 9), (21, 9), (19, 4), (13, 4)]), METAIS[nivel])
    t.camada(circulo(16, 6.5, 3), ROXO)
    t.ponto(15, 5, hexa("#ffffff"))
    runas(t, nivel, [(9, 19), (23, 19), (16, 27), (11, 25), (21, 25)])


def graal(t: Tela, nivel: str, degrau: int) -> None:
    """Platina: o cálice de quem conquistou todo o resto."""
    platina = ["#1f2933", "#7b8794", "#cbd2d9", "#f5f7fa", "#ffffff"]
    t.camada(poligono([(7, 4), (25, 4), (23, 12), (18, 16), (14, 16), (9, 12)]), platina)
    t.camada(retangulo(14, 16, 17, 22) | poligono([(9, 28), (23, 28), (20, 23), (12, 23)]), platina)
    for (x, c) in ((11, AZUL), (16, VERMELHO), (21, METAIS["esmeralda"])):
        t.camada(circulo(x, 8, 1.5), c, contorno=False)
    t.pintar(retangulo(8, 4, 24, 5), "#ffffff")


def sino(t: Tela, nivel: str, degrau: int) -> None:
    """Questão do Dia: o sino da torre que toca todo dia."""
    t.camada(retangulo(4, 3, 27, 5), MADEIRA)
    t.camada(retangulo(4, 3, 6, 29) | retangulo(25, 3, 27, 29), MADEIRA)
    t.camada(poligono([(12, 8), (20, 8), (22, 14), (23, 21), (25, 23), (7, 23), (9, 21), (10, 14)]), METAIS[nivel])
    t.camada(retangulo(14, 5, 17, 8), METAIS[nivel])
    t.camada(circulo(16, 25, 2), METAIS["prata"])
    t.pintar(linha(10.5, 19, 21.5, 19, 0.5), METAIS[nivel][1])
    for i in range(degrau + 1):
        t.pintar(linha(2, 10 + i * 4, 3, 10 + i * 4, 0.5), "#fde68a")
        t.pintar(linha(29, 10 + i * 4, 30, 10 + i * 4, 0.5), "#fde68a")


def portao(t: Tela, nivel: str, degrau: int) -> None:
    """Fila zerada: o portão da masmorra aberto, sem ninguém esperando."""
    arco = retangulo(4, 10, 27, 29) | circulo(15.5, 11, 11.5)
    t.camada(arco & retangulo(0, 0, 31, 29), PEDRA)
    vao = (retangulo(9, 12, 22, 29) | circulo(15.5, 12.5, 6.5)) & retangulo(0, 0, 31, 29)
    t.pintar(vao, "#1c1917")
    grade = set()
    for x in (10, 13, 16, 19, 22):
        grade |= retangulo(x, 6, x, 13)
    grade |= retangulo(9, 13, 22, 13) | retangulo(9, 9, 22, 9)
    t.camada(grade & vao, METAIS[nivel], contorno=False)
    t.pintar(retangulo(9, 26, 22, 29), "#44403c")
    t.brilho(15, 21, "#fde68a")


def relogio_sol(t: Tela, nivel: str, degrau: int) -> None:
    """Cronograma: o relógio de sol, que não perde um dia."""
    t.camada(elipse(16, 20, 13, 7), PEDRA)
    t.camada(elipse(16, 19, 11, 5.5), METAIS[nivel], contorno=False)
    for i in range(7):
        a = math.pi + i * math.pi / 6
        t.pintar(linha(16 + math.cos(a) * 6, 19 + math.sin(a) * 3, 16 + math.cos(a) * 10, 19 + math.sin(a) * 5, 0.4), METAIS[nivel][0])
    t.camada(poligono([(16, 19), (16, 6), (22, 19)]), METAIS["prata"])
    t.camada(circulo(25, 6, 3), METAIS["ouro"])


def estandarte_reino(t: Tela, nivel: str, degrau: int) -> None:
    """Simulado Nacional: o estandarte do reino, um a cada edição."""
    t.camada(retangulo(15, 2, 16, 30), MADEIRA)
    t.camada(circulo(15.5, 2, 1.8), METAIS[nivel])
    t.camada(poligono([(5, 5), (26, 5), (26, 23), (15.5, 18), (5, 23)]), TECIDO_AZUL)
    t.camada(poligono([(10, 10), (12, 13), (15.5, 9), (19, 13), (21, 10), (20, 15), (11, 15)]), METAIS[nivel])
    for i in range(degrau + 1):
        t.ponto(9 + i * 7, 20 - (1 if i == 1 else 0), hexa("#fde68a"))


def brasao(t: Tela, nivel: str, degrau: int) -> None:
    """Elite nacional: o brasão entre os louros."""
    louros(t, 16, 17, 12)
    t.camada(poligono([(9, 7), (23, 7), (23, 16), (16, 26), (9, 16)]), METAIS[nivel])
    t.camada(poligono([(11, 9), (21, 9), (21, 15.5), (16, 23.5), (11, 15.5)]), TECIDO_VERMELHO, contorno=False)
    t.camada(estrela_forma(16, 15, 4.5, 2), METAIS["ouro"], contorno=False)


def estrela_forma(cx: float, cy: float, r: float, ri: float) -> set[tuple[int, int]]:
    return poligono([(cx + math.cos(-math.pi / 2 + i * math.pi / 5) * (r if i % 2 == 0 else ri), cy + math.sin(-math.pi / 2 + i * math.pi / 5) * (r if i % 2 == 0 else ri)) for i in range(10)])


def coroa_louros(t: Tela, nivel: str, degrau: int) -> None:
    """Campeão nacional: a coroa de louros dourada."""
    folhas = ["#3d2804", "#946512", "#d9a23a", "#f5cd6b", "#fff4cf"]
    for lado in (-1, 1):
        for i in range(8):
            a = math.radians(95 + i * 21)
            x, y = 16 - lado * math.cos(a) * 11, 17 - math.sin(a) * 11
            t.camada(circulo(x, y, 1.6) | circulo(x - lado * 1.2, y + 1, 1.1), folhas)
    t.camada(poligono([(13, 27), (16, 24), (19, 27), (17, 30), (15, 30)]), TECIDO_VERMELHO)
    t.camada(estrela_forma(16, 15, 5, 2.2), METAIS["ouro"])


def lanca_justa(t: Tela, nivel: str, degrau: int) -> None:
    """Campeão da semana: a lança de justa com a flâmula."""
    t.camada(poligono([(9, 21), (11, 23), (29, 3), (28, 2)]), METAIS["prata"])
    t.camada(poligono([(5, 18), (14, 27), (14, 21), (11, 17)]) | circulo(11, 21, 4.6), METAIS[nivel])
    t.camada(linha(4, 28, 8.5, 23.5, 2.6), MADEIRA)
    t.camada(poligono([(20, 11), (27, 16), (23, 17), (26, 21), (17, 15)]), TECIDO_VERMELHO)
    t.brilho(9, 18, "#ffffff")


def escudo_torneio(t: Tela, nivel: str, degrau: int) -> None:
    """Dono da arena: o escudo do torneio com uma marca por semana no pódio."""
    t.camada(poligono([(6, 5), (26, 5), (26, 15), (16, 29), (6, 15)]), METAIS[nivel])
    t.camada(poligono([(8.5, 7.5), (23.5, 7.5), (23.5, 14.5), (16, 26), (8.5, 14.5)]), TECIDO_VERMELHO, contorno=False)
    t.pintar(linha(9, 8, 23, 22, 1.2), "#fbf6ea")
    for i in range(4):
        t.pintar(retangulo(11 + i * 3, 10, 11 + i * 3, 13), METAIS[nivel][3])


def trono(t: Tela, nivel: str, degrau: int) -> None:
    """Rei da arena: o trono de quem não sai do primeiro lugar."""
    t.camada(poligono([(9, 3), (12, 6), (16, 2), (20, 6), (23, 3), (23, 18), (9, 18)]), METAIS[nivel])
    t.camada(retangulo(11, 8, 21, 17), TECIDO_VERMELHO, contorno=False)
    t.camada(retangulo(6, 17, 26, 21), METAIS[nivel])
    t.camada(retangulo(8, 20, 24, 23), TECIDO_VERMELHO)
    t.camada(retangulo(7, 23, 9, 29) | retangulo(23, 23, 25, 29), MADEIRA)
    t.camada(circulo(16, 5.5, 1.6), AZUL, contorno=False)


def chaves(t: Tela, nivel: str, degrau: int) -> None:
    """Indicação: as chaves do castelo que você entrega aos amigos."""
    n = (1, 2, 3)[min(degrau, 2)]
    for i in range(n):
        dx = (i - (n - 1) / 2) * 6
        t.camada(circulo(16 + dx, 8, 4) - circulo(16 + dx, 8, 2), METAIS[nivel])
        t.camada(retangulo(round(15 + dx), 11, round(16 + dx), 27), METAIS[nivel])
        t.camada(retangulo(round(17 + dx), 22, round(19 + dx), 23) | retangulo(round(17 + dx), 25, round(19 + dx), 26), METAIS[nivel])
    if degrau >= 2:
        t.camada(poligono([(11, 3), (13, 0.5), (16, 2.5), (19, 0.5), (21, 3)]), METAIS["ouro"])


def tenda(t: Tela, nivel: str, degrau: int) -> None:
    """Turma completa: o acampamento com a tenda do grupo."""
    t.camada(poligono([(16, 4), (29, 27), (3, 27)]), TECIDO_AZUL)
    t.pintar(poligono([(16, 13), (20.5, 27), (11.5, 27)]), "#0b1a3d")
    t.camada(linha(16, 4, 16, 1, 0.6), MADEIRA)
    t.camada(poligono([(16.5, 1), (21, 2.2), (16.5, 3.4)]), TECIDO_VERMELHO)
    t.camada(retangulo(2, 27, 29, 28), METAIS[nivel])
    for i in range(5):
        t.ponto(5 + i * 5, 30, hexa("#fde68a"))


def lupa(t: Tela, nivel: str, degrau: int) -> None:
    """Revisor de banca: a lupa sobre o pergaminho com o erro encontrado."""
    t.camada(retangulo(4, 6, 21, 27), PERGAMINHO)
    for y in (10, 13, 16, 19, 22):
        t.pintar(linha(7, y, 18, y, 0.5), "#9c7a45")
    t.pintar(linha(8, 15, 13, 17, 0.7), "#b3423a")
    t.camada(linha(23, 23, 29, 29, 2.4), MADEIRA)
    t.camada(circulo(18, 18, 7) - circulo(18, 18, 5), METAIS[nivel])
    t.camada(circulo(18, 18, 5), ["#4b6b80", "#9fc3d6", "#cfe6f2", "#eef8fd", "#ffffff"], contorno=False)
    t.pintar(linha(15, 17, 20, 19, 0.6), "#b3423a")
    t.ponto(16, 15, hexa("#ffffff"))


def livro_aberto(t: Tela, nivel: str, degrau: int) -> None:
    """Conselho editorial: o livro aberto com a pena do crítico."""
    t.camada(poligono([(2, 10), (15.5, 12), (15.5, 28), (2, 26)]), PERGAMINHO)
    t.camada(poligono([(16.5, 12), (30, 10), (30, 26), (16.5, 28)]), PERGAMINHO)
    t.camada(retangulo(1, 26, 30, 28), COURO)
    for y in (16, 19, 22):
        t.pintar(linha(4, y - 1, 13, y, 0.4) | linha(19, y, 28, y - 1, 0.4), "#9c7a45")
    t.camada(poligono([(27, 1), (30, 3), (21, 17), (19, 18), (20, 15)]), ["#3a3a3a", "#d4dde0", "#f4f7f8", "#ffffff", "#ffffff"])
    t.camada(retangulo(14, 10, 17, 12), METAIS[nivel], contorno=False)


FORMAS.update({
    "calibrado": balanca, "contraCorrente": escudo_errante, "completo": tavola, "notaDeCorte": edital, "curva": escadaria,
    "runSemDano": amuleto, "chefe-sem-morrer": estus, "chefe-teot": espada_na_pedra, "chefe-new-game": anel_runico,
    "chefe-platina": graal, "pontual": sino, "filaZerada": portao, "cronograma": relogio_sol,
    "nacional": estandarte_reino, "nacional-elite": brasao, "nacional-campeao": coroa_louros,
    "arena-campeao": lanca_justa, "arena-podio-4": escudo_torneio, "arena-rei": trono,
    "indicacao": chaves, "indicacao-turma": tenda, "revisor": lupa, "editorial": livro_aberto,
})

# ---- Lote 3 (15/10/2026): revisão e Flashcards, mesmo estilo medieval ----
CARTA = ["#3a2a14", "#b8975c", "#e9d6a8", "#f7ecd0", "#fffaf0"]


def girar(cx: float, cy: float, pontos: list[tuple[float, float]], ang: float) -> list[tuple[float, float]]:
    c, s_ = math.cos(ang), math.sin(ang)
    return [(cx + (x - cx) * c - (y - cy) * s_, cy + (x - cx) * s_ + (y - cy) * c) for (x, y) in pontos]


def pergaminhos(t: Tela, nivel: str, degrau: int) -> None:
    """Revisões feitas: a pilha de pergaminhos relidos, um a mais a cada nível."""
    n = min(4, degrau + 1)
    topo = 0
    for i in range(n):
        y = 25 - i * 5
        x0 = 7 + (i % 2) * 2
        t.camada(retangulo(x0, y - 2, x0 + 16, y + 2), PERGAMINHO)
        t.camada(circulo(x0, y, 2.6) | circulo(x0 + 16, y, 2.6), PERGAMINHO)
        t.pintar(linha(x0, y - 1.5, x0, y + 1.5, 0.3) | linha(x0 + 16, y - 1.5, x0 + 16, y + 1.5, 0.3), PERGAMINHO[1])
        topo = y
    t.camada(retangulo(15, topo - 2, 17, topo + 5), TECIDO_VERMELHO, contorno=False)
    t.camada(circulo(16, topo + 6, 2.6), METAIS[nivel])
    t.brilho(9, topo - 4, "#fff8e6")


def tabua(t: Tela, nivel: str, degrau: int) -> None:
    """Constância na revisão: a tábua de pedra com os dias riscados, grupo a grupo."""
    t.camada(retangulo(5, 9, 26, 29) | circulo(15.5, 10, 10.5) & retangulo(5, 0, 26, 12), PEDRA)
    t.camada(retangulo(5, 27, 26, 29), METAIS[nivel])
    grupos = [(8, 11), (17, 11), (8, 19), (17, 19)][: min(4, degrau + 1)]
    for (x, y) in grupos:
        for k in range(4):
            t.pintar(linha(x + k * 1.6, y, x + k * 1.6, y + 5, 0.3), METAIS[nivel][3])
        t.pintar(linha(x - 0.8, y + 4.5, x + 5.6, y + 0.5, 0.3), METAIS[nivel][4])
    t.brilho(10, 6, "#e7e5e4")


def trompa(t: Tela, nivel: str, degrau: int) -> None:
    """Resgate de atrasadas: a trompa que chama de volta quem ficou para trás."""
    t.camada(linha(6, 25, 13, 28, 0.8) | linha(13, 28, 23, 22, 0.8), MADEIRA, contorno=False)
    t.camada(poligono([(3, 25), (5, 21), (16, 13), (21, 6), (28, 13), (22, 18), (8, 27)]), OSSO)
    t.camada(circulo(24.5, 9.5, 5.2), OSSO)
    t.pintar(circulo(25.2, 8.8, 3), "#3b2f1e")
    t.camada(circulo(24.5, 9.5, 5.2) - circulo(24.5, 9.5, 4.2), METAIS[nivel], contorno=False)
    for (x, y) in ((10, 22), (16, 17)):
        t.camada(poligono(girar(x, y, [(x - 1, y - 3), (x + 1, y - 3), (x + 1, y + 3), (x - 1, y + 3)], math.radians(-50))), METAIS[nivel], contorno=False)
    for i in range(min(3, degrau + 1)):
        t.pintar(linha(27 + i * 1.5, 2 + i * 0.5, 30, 4 + i * 2, 0.3), "#fde68a")


def muralha(t: Tela, nivel: str, degrau: int) -> None:
    """Muralha derrubada: cem revisões num dia abrem o rombo na muralha."""
    parede = retangulo(3, 11, 28, 27)
    for x in (3, 9, 21, 27):
        parede |= retangulo(x - 0 if x < 27 else 25, 7, (x + 3) if x < 27 else 28, 11)
    rombo = poligono([(11, 11), (21, 11), (19, 17), (17, 27), (13, 27), (12, 18)])
    t.camada(parede - rombo, PEDRA)
    t.pintar(rombo & retangulo(0, 0, 31, 27), "#0c0a09")
    for y in (15, 19, 23):
        t.pintar(linha(3, y, 10, y, 0.3) | linha(21, y, 28, y, 0.3), PEDRA[1])
    for (x, y) in ((8, 29), (12, 29), (17, 29), (22, 29), (25, 28)):
        t.camada(circulo(x, y, 1.6), PEDRA)
    t.camada(estrela_forma(16, 20, 3.4, 1.4), METAIS[nivel], contorno=False)


def poco(t: Tela, nivel: str, degrau: int) -> None:
    """Profundezas: o poço com a escada em espiral; cada nível acende mais uma tocha."""
    t.camada(circulo(16, 16, 13.5), PEDRA)
    for r, c in ((10.5, "#292524"), (8, "#1c1917"), (5, "#0c0a09")):
        t.pintar(circulo(16, 16, r), c)
    for k in range(12):
        a = k * 0.62
        r = 9.5 - k * 0.55
        x, y = 16 + math.cos(a) * r, 16 + math.sin(a) * r
        t.camada(retangulo(round(x) - 1, round(y) - 1, round(x) + 1, round(y)), PEDRA, contorno=False)
    t.camada(circulo(16, 16, 1.8), METAIS[nivel], contorno=False)
    for i in range(min(5, degrau + 1)):
        a = -math.pi / 2 + i * 2 * math.pi / 5
        t.brilho(round(16 + math.cos(a) * 13), round(16 + math.sin(a) * 13), "#fbbf24")


def leque_cartas(t: Tela, nivel: str, degrau: int) -> None:
    """Mestre da revisão (Flashcards): o leque de cartas, uma a mais a cada nível."""
    n = min(5, degrau + 2)
    for i in range(n):
        ang = math.radians((i - (n - 1) / 2) * 16)
        t.camada(poligono(girar(16, 28, [(11, 8), (21, 8), (21, 26), (11, 26)], ang)), CARTA)
    frente = girar(16, 28, [(11, 8), (21, 8), (21, 26), (11, 26)], math.radians(((n - 1) / 2) * 16))
    cx = sum(x for x, _ in frente) / 4
    cy = sum(y for _, y in frente) / 4
    t.camada(poligono([(cx, cy - 4), (cx + 3, cy), (cx, cy + 4), (cx - 3, cy)]), METAIS[nivel])
    t.camada(retangulo(9, 28, 23, 29), METAIS[nivel])


def astrolabio(t: Tela, nivel: str, degrau: int) -> None:
    """Especialista (Flashcards): o astrolábio de quem conhece cada canto de uma área."""
    t.camada(poligono([(12, 29), (20, 29), (18, 25), (14, 25)]), MADEIRA)
    t.camada(circulo(16, 14, 11.5) - circulo(16, 14, 9.5), METAIS[nivel])
    t.camada(elipse(16, 14, 9, 3.4) - elipse(16, 14, 7.6, 2.2), METAIS["prata" if nivel != "prata" else "ouro"], contorno=False)
    t.camada(estrela_forma(16, 14, 4.5, 1.8), METAIS["ouro"], contorno=False)
    t.pintar(linha(9, 21, 23, 7, 0.4), METAIS[nivel][0])
    for i in range(min(4, degrau + 1)):
        a = math.pi * (0.75 + i * 0.5)
        t.camada(circulo(16 + math.cos(a) * 10.5, 14 + math.sin(a) * 10.5, 1.4), AZUL if i % 2 else VERMELHO, contorno=False)


def livro_bestiario(t: Tela, nivel: str, degrau: int) -> None:
    """Bestiário (Flashcards): o livro de couro marcado pelas garras das feras vencidas."""
    t.camada(retangulo(7, 4, 25, 28), COURO)
    t.camada(retangulo(7, 4, 9, 28), MADEIRA, contorno=False)
    for (x, y) in ((24, 5), (24, 27)):
        t.camada(retangulo(x - 2, y - 1, x + 1, y + 1) & retangulo(10, 4, 25, 28), METAIS[nivel], contorno=False)
    for k in range(3):
        t.pintar(linha(12 + k * 3, 8, 17 + k * 3, 19, 0.8), "#1c0a06")
        t.pintar(linha(13 + k * 3, 8, 18 + k * 3, 19, 0.3), "#e08b6f")
    if degrau >= 1:
        t.camada(circulo(17, 23.5, 2.2), METAIS[nivel])
        t.ponto(17, 23, hexa("#ffffff"))
    if degrau >= 2:
        t.camada(retangulo(24, 13, 27, 17), METAIS["ouro"])


def presas(t: Tela, nivel: str, degrau: int) -> None:
    """Caçador de dragões (secreta): as presas arrancadas aos dragões, num cordão."""
    corda = set()
    for i in range(23):
        x = 5 + i
        corda |= circulo(x, 5 + 0.03 * (x - 16) ** 2 * -1 + 6, 0.6)
    t.camada(corda, MADEIRA, contorno=False)
    xs = [16] if degrau == 0 else [12, 20]
    for j, x in enumerate(xs):
        rampa = OSSO if j == 0 else ["#3b0a05", "#9a1c0c", "#e2491d", "#fb923c", "#fde68a"]
        t.camada(poligono([(x - 3, 10), (x + 3, 10), (x + 2, 19), (x + 0.5, 27), (x - 1.5, 19)]), rampa)
        t.camada(retangulo(x - 3, 9, x + 3, 11), METAIS[nivel])
    t.brilho(6, 24, "#fde68a")


def corrente(t: Tela, nivel: str, degrau: int) -> None:
    """Sem errar (Flashcards): a corrente sem nenhum elo partido."""
    n = (4, 6, 7)[min(degrau, 2)]
    passo = min(5.0, 24 / (n - 1))
    for i in range(n):
        d = (i - (n - 1) / 2) * passo
        x, y = 16 + d * 0.7071, 16 - d * 0.7071
        if i % 2 == 0:
            t.camada(circulo(x, y, 3.0) - circulo(x, y, 1.4), METAIS[nivel])
        else:
            t.camada(poligono(girar(x, y, [(x - 3.2, y - 1.1), (x + 3.2, y - 1.1), (x + 3.2, y + 1.1), (x - 3.2, y + 1.1)], math.radians(-45))), METAIS[nivel])
    t.brilho(6, 6, "#ffffff")


def carta_lendaria(t: Tela, nivel: str, degrau: int) -> None:
    """Colecionador de lendários (Flashcards): a carta lendária, com coroa e gema."""
    for i in range(min(3, degrau + 1), 0, -1):
        t.camada(retangulo(9 + i * 2, 7 - i, 22 + i * 2, 28 - i), CARTA)
    t.camada(retangulo(8, 7, 22, 29), METAIS[nivel])
    t.camada(retangulo(10, 9, 20, 27), CARTA, contorno=False)
    t.camada(poligono([(15, 12), (19, 18), (15, 24), (11, 18)]), ROXO)
    t.ponto(14, 15, hexa("#ffffff"))
    t.camada(poligono([(10, 4), (12, 7), (15, 3), (18, 7), (20, 4), (20, 8), (10, 8)]), METAIS["ouro"])


FORMAS.update({
    "revisoes": pergaminhos, "constancia": tabua, "resgate": trompa, "secreta-muralha": muralha,
    "fcProfundezas": poco, "fcMestreRevisao": leque_cartas, "fcEspecialista": astrolabio, "fcBestiario": livro_bestiario,
    "fcDragoes": presas, "fcSemErrar": corrente, "fcLendarios": carta_lendaria,
})

# ---------- lote 4 (16/10/2026): Biblioteca de Resumos, no estilo dos easter eggs ----------
# Pedido do Tales: os emblemas de quem lê os resumos com a mesma arte dos pequenos encontros
# (scripts/eventos/gerar.py): objetos com mais detalhe (miolo, reflexo, fita, brilho), as cores
# da marca (verde do site, creme, dourado) e o metal do nível nas peças de destaque.
VERDE_TOMO = ["#062a24", "#0d5247", "#14655e", "#2f9a86", "#9fe3d2"]
LOMBADA = ["#04241f", "#0a3f37", "#0d5247", "#1f7a6a", "#5cc9ad"]
CREME = ["#4a3418", "#c9a86a", "#f2dfb4", "#fff3d6", "#ffffff"]
TINTA = ["#05070d", "#141b2e", "#22304f", "#3e5a8a", "#9db8e8"]
PENA_BRANCA = ["#3a3f44", "#aab4ba", "#e4ecee", "#ffffff", "#ffffff"]
PENUGEM = ["#2a1608", "#6b4423", "#9a6a3c", "#c79a63", "#ecd2a4"]
# Cores do marca-texto, as mesmas do leitor (amarelo, verde, rosa, azul, roxo): faixa e traço do texto.
GRIFOS = [("#f8e27a", "#9c7a1a"), ("#a7ecb4", "#2f7a46"), ("#f7b6d0", "#9b3a62"), ("#a9d8f7", "#2b5f8a"), ("#d6bdf7", "#5b3a91")]
LOMBADAS = [
    ["#3b0a0a", "#7f1d1d", "#b3423a", "#e07a6a", "#ffd2c9"],
    VERDE_TOMO,
    ["#0b1a3d", "#1e3a8a", "#2b5fa8", "#60a5fa", "#dbeafe"],
    ["#3d2804", "#946512", "#c9952f", "#f5cd6b", "#fff4cf"],
    ["#2a0a3d", "#5b2a85", "#7b3fa0", "#b07fd6", "#f3e8ff"],
    ["#3d1a06", "#a2531c", "#d06a1f", "#f2a95a", "#ffd9a8"],
    ["#1f2427", "#3a4246", "#566166", "#7d8b90", "#b7c3c7"],
]


def fita_marcador(t: Tela, x: int, y0: int, y1: int, rampa: list[str]) -> None:
    """Fita de marcar página, com a ponta em V."""
    t.camada(poligono([(x, y0), (x + 3, y0), (x + 3, y1), (x + 1.5, y1 - 1.6), (x, y1)]), rampa)


def bib_marcas(t: Tela, nivel: str, degrau: int) -> None:
    """Marcações: a folha do resumo com trechos grifados (uma cor a mais por nível) e o marca-texto."""
    t.camada(poligono([(4, 5), (18, 5), (22, 9), (22, 29), (4, 29)]), CREME)
    t.camada(poligono([(18, 5), (18, 9), (22, 9)]), ["#4a3418", "#c9a86a", "#e4cf9f", "#e4cf9f", "#fff3d6"], contorno=False)  # canto dobrado
    t.pintar(retangulo(6, 7, 12, 7), "#14655e")  # título do resumo
    capitular = degrau >= 3
    if capitular:  # capitular iluminada, como nos códices
        t.camada(retangulo(6, 10, 10, 14), METAIS["ouro"])
        t.pintar(retangulo(7, 11, 9, 13), "#14655e" if nivel == "esmeralda" else "#7b3fa0")
        t.pintar({(8, 11), (8, 12), (7, 13), (8, 13), (9, 13)}, "#fff4cf")
    grifadas = min(5, degrau + 1)
    for i, y in enumerate((11, 14, 17, 20, 23, 26)):
        x0 = 12 if (capitular and i <= 1) else 6
        x1 = 15 if i % 3 == 2 else 19
        if i < grifadas:
            faixa, traco = GRIFOS[i]
            t.pintar(retangulo(x0 - 1, y - 1, x1 + 1, y + 1), faixa)
            t.pintar(retangulo(x0, y, x1, y), traco)
        else:
            t.pintar(retangulo(x0, y, x1, y), "#b39465")
    # Marca-texto em diagonal: corpo no metal do nível, tampa e ponta chanfrada na cor do grifo.
    faixa, traco = GRIFOS[min(4, grifadas - 1)]
    t.camada(linha(18, 20, 26.5, 8.5, 3.6), METAIS[nivel])
    t.pintar(linha(19.6, 16.6, 24.6, 9.8, 0.5), METAIS[nivel][4])
    t.camada(linha(26.3, 8.6, 29, 4.6, 3.8), ["#1f2427", traco, faixa, "#ffffff", "#ffffff"])
    t.camada(poligono([(14.6, 21.6), (17, 18.6), (19.6, 20.8), (16.4, 23.8)]), ["#1f2427", traco, faixa, faixa, "#ffffff"])


def bib_notas(t: Tela, nivel: str, degrau: int) -> None:
    """Notas na margem: a ficha com glosas em tinta vermelha, o tinteiro e a pena."""
    t.camada(retangulo(3, 4, 21, 26), PERGAMINHO)
    t.pintar(retangulo(4, 5, 20, 5), "#fff8e6")
    t.pintar(retangulo(9, 6, 9, 25), "#d99a8a")  # a linha da margem
    for y in (8, 11, 14, 17, 20, 23):
        t.pintar(retangulo(11, y, 19 if y % 2 == 0 else 17, y), "#9c7a45")
    notas = min(4, degrau + 1)
    for i in range(notas):
        y = 7 + i * 4
        t.pintar({(4, y + 1), (5, y), (6, y + 1), (7, y)}, "#b3423a")  # glosa rabiscada na margem
        t.pintar({(5, y + 2), (6, y + 2)}, "#d33a3a")
    if degrau >= 2:
        fita_marcador(t, 14, 1, 7, VERMELHO)
    if degrau >= 3:  # lacre com o selo
        t.camada(circulo(6.5, 23, 2.6), VERMELHO)
        t.ponto(5, 22, hexa("#ffd2c9"))
    # Tinteiro de vidro escuro com gargalo no metal do nível.
    t.camada(poligono([(17, 29), (17, 23), (19, 21), (27, 21), (29, 23), (29, 29)]), TINTA)
    t.pintar(retangulo(18, 24, 18, 27), "#6f8ccc")
    t.ponto(19, 23, hexa("#cfe6f2"))  # reflexo no vidro
    t.camada(retangulo(19, 18, 26, 20), METAIS[nivel])
    t.pintar(retangulo(20, 18, 24, 18), METAIS[nivel][4])
    # Pena branca saindo do tinteiro para o alto.
    t.camada(poligono([(22.5, 19), (25, 9), (29, 2), (28, 9), (24.2, 19)]), PENA_BRANCA)
    t.pintar(linha(23.3, 18.5, 28.4, 3.2, 0.5), "#9fb0b4")


def bib_abertos(t: Tela, nivel: str, degrau: int) -> None:
    """Resumos abertos: o tomo verde aberto, a página virando e a fita do marcador."""
    # Capa por trás, no verde do site, com cantos no metal do nível.
    t.camada(poligono([(2, 10), (16, 13), (30, 10), (30, 26), (16, 29), (2, 26)]), VERDE_TOMO)
    for (x, y) in ((3, 25), (28, 25)):
        t.camada(retangulo(x, y, x + 1, y + 1), METAIS[nivel], contorno=False)
    # Páginas.
    t.camada(poligono([(4, 8), (15.5, 11), (15.5, 26), (4, 23.5)]), CREME)
    t.camada(poligono([(16.5, 11), (28, 8), (28, 23.5), (16.5, 26)]), CREME)
    for k in range(4):
        y = 13 + k * 2.6
        t.pintar(linha(6, y - 1.3, 13.5, y + 0.6, 0.5), "#b39465")
        t.pintar(linha(18.5, y + 0.6, 26, y - 1.3, 0.5), "#b39465")
    t.pintar(retangulo(16, 11, 16, 26), "#9c7a45")
    # A página virando, com a sombra na dobra.
    t.camada(poligono([(16.5, 11), (22, 4), (25, 6.5), (19.5, 13)]), CREME)
    t.pintar(linha(17.5, 11.5, 22.5, 5.5, 0.5), "#c9a86a")
    fita_marcador(t, 14, 24, 31, VERMELHO)
    if degrau >= 1:
        fita_marcador(t, 18, 24, 30, ["#3d2804", "#946512", "#d9a23a", "#f5cd6b", "#fff4cf"])
    t.brilho(6, 4, "#fff4cf")


def bib_concluidos(t: Tela, nivel: str, degrau: int) -> None:
    """Resumos concluídos: a prateleira, com 1, 3 e 7 tomos lidos e o aparador no metal do nível."""
    quantos = (1, 3, 7)[min(degrau, 2)]
    t.camada(retangulo(2, 27, 29, 29), MADEIRA)
    t.pintar(retangulo(3, 27, 28, 27), "#d9a877")
    if quantos == 1:
        # Um tomo grande, de pé, com o selo de lido na capa e a fita do marcador.
        t.camada(retangulo(9, 6, 20, 26), VERDE_TOMO)
        t.camada(retangulo(9, 6, 11, 26), LOMBADA, contorno=False)
        t.camada(retangulo(21, 8, 22, 26), CREME)
        for y in (9, 23):
            t.pintar(retangulo(12, y, 19, y), "#e2ad45")
        t.camada(circulo(16, 15.5, 3.8), ["#3d2804", "#946512", "#d9a23a", "#f5cd6b", "#fff4cf"])
        t.pintar({(14, 15), (15, 16), (16, 17), (17, 16), (18, 15), (18, 14)} - {(18, 14)} | {(17, 15), (18, 14)}, "#0d5247")
        fita_marcador(t, 16, 25, 31, VERMELHO)
        x = 23
    else:
        alturas = [19, 16, 21, 17, 20, 15, 18]
        larg = 3 if quantos == 7 else 4
        x = 5 if quantos == 7 else 8
        for i in range(quantos):
            h = alturas[i]
            y0 = 27 - h
            t.camada(retangulo(x, y0, x + larg - 1, 26), LOMBADAS[i % len(LOMBADAS)])
            t.pintar(retangulo(x, y0 + 3, x + larg - 1, y0 + 3), "#e2ad45")
            t.pintar(retangulo(x, 23, x + larg - 1, 23), "#e2ad45")
            x += larg + 1
        t.camada(estrela_forma(4.5 if quantos == 7 else 5.5, 6, 3.4, 1.4), METAIS["ouro"])
    # Aparador de livros (metal do nível) à direita.
    t.camada(poligono([(x, 26), (x, 15), (x + 2, 15), (x + 4, 26)]), METAIS[nivel])


def bib_tempo(t: Tela, nivel: str, degrau: int) -> None:
    """Tempo de leitura: a ampulheta em cima do tomo; a areia desce um pouco mais a cada nível."""
    # Tomo deitado na base.
    t.camada(retangulo(4, 24, 27, 29), VERDE_TOMO)
    t.camada(retangulo(6, 25, 27, 27), CREME, contorno=False)
    for x in range(8, 27, 3):
        t.ponto(x, 26, hexa("#c9a86a"))
    t.camada(retangulo(4, 24, 6, 29), LOMBADA, contorno=False)
    t.pintar(retangulo(4, 28, 27, 28), "#0d5247")
    # Ampulheta.
    t.camada(retangulo(8, 2, 23, 4) | retangulo(8, 21, 23, 23), MADEIRA)
    t.pintar(retangulo(9, 2, 22, 2) | retangulo(9, 21, 22, 21), "#d9a877")
    vidro = poligono([(10, 5), (21, 5), (17, 12.5), (21, 20.5), (10, 20.5), (14, 12.5)])
    t.camada(vidro, ["#2f3a3e", "#9fc3d6", "#cfe6f2", "#eef8fd", "#ffffff"])
    areia = ["#7a4a12", "#c98a2e", "#e8b34f", "#f5d58a", "#fff1c2"]
    queda = min(4, degrau)
    topo = 7 + queda
    if topo < 11.5:
        t.camada(poligono([(11 + (topo - 6) * 0.5, topo), (20 - (topo - 6) * 0.5, topo), (16.6, 11.5), (14.4, 11.5)]), areia, contorno=False)
    altura = 2 + queda * 1.6
    t.camada(poligono([(15.5, 20 - altura), (20.2, 20), (10.8, 20)]), areia, contorno=False)
    t.pintar(retangulo(15, 12, 15, 19 - int(altura)), "#e8b34f")
    t.pintar({(12, 6), (12, 7), (13, 8)}, "#ffffff")
    t.camada(retangulo(8, 5, 9, 20) | retangulo(22, 5, 23, 20), METAIS[nivel])
    t.pintar(retangulo(8, 5, 8, 20), METAIS[nivel][4])


def bib_dias(t: Tela, nivel: str, degrau: int) -> None:
    """Dias de leitura: a folhinha com o cabeçalho verde, os dias riscados e a fita do marcador."""
    t.camada(retangulo(5, 7, 26, 28), CREME)
    t.camada(retangulo(5, 6, 26, 11), VERDE_TOMO)
    t.pintar(retangulo(6, 7, 25, 7), "#5cc9ad")
    # Livrinho no cabeçalho.
    t.pintar(retangulo(13, 8, 15, 10) | retangulo(16, 8, 18, 10), "#fff3d6")
    t.pintar(retangulo(15, 8, 16, 10), "#c9a86a")
    for x in (9, 21):
        t.camada(retangulo(x, 3, x + 1, 8), METAIS[nivel])
    marcados = (3, 7, 11, 16, 16)[min(degrau, 4)]
    k = 0
    for lin in range(4):
        for col in range(4):
            x, y = 8 + col * 4, 13 + lin * 4
            if k < marcados:  # dia lido: carimbo verde (dourado nos níveis altos)
                t.pintar(retangulo(x, y, x + 2, y + 2), "#d9a23a" if degrau >= 3 else "#14655e")
                t.ponto(x, y, hexa("#f5cd6b" if degrau >= 3 else "#5cc9ad"))
                t.ponto(x + 2, y + 2, hexa("#946512" if degrau >= 3 else "#0d5247"))
            else:
                t.pintar(retangulo(x, y, x + 2, y + 2), "#e4cf9f")
            k += 1
    fita_marcador(t, 22, 26, 31, VERMELHO)


def coruja_biblioteca(t: Tela, nivel: str, degrau: int) -> None:
    """Secreta: a coruja de madrugada em cima da pilha de resumos, com a lua por trás."""
    t.camada(circulo(24.5, 6.5, 4.6), ["#4a3f2c", "#e9dfc6", "#f6ebc8", "#fff8e6", "#ffffff"])
    for (x, y) in circulo(26.8, 5.0, 3.7):  # lua crescente: recorta o disco
        t.px[y][x] = None
    t.camada(retangulo(4, 25, 27, 29), VERDE_TOMO)
    t.camada(retangulo(6, 26, 27, 28), CREME, contorno=False)
    t.camada(retangulo(6, 21, 25, 24), LOMBADAS[0])
    t.camada(retangulo(8, 22, 25, 23), CREME, contorno=False)
    # Corpo e cabeça.
    t.camada(poligono([(9, 21), (8.5, 14), (11, 9), (21, 9), (23.5, 14), (23, 21)]), PENUGEM)
    t.camada(poligono([(9.5, 10), (9, 5), (13, 8.5)]), PENUGEM)
    t.camada(poligono([(22.5, 10), (23, 5), (19, 8.5)]), PENUGEM)
    t.camada(poligono([(12, 20.5), (12.5, 15), (19.5, 15), (20, 20.5)]), CREME, contorno=False)
    for (x, y) in ((14, 17), (17, 17), (15.5, 19)):
        t.pintar({(int(x), int(y)), (int(x) + 1, int(y) + 1)}, "#c9a86a")
    for cx in (13.2, 18.8):
        t.camada(circulo(cx, 12, 2.6), ["#3d2804", "#f5cd6b", "#fde68a", "#fff4cf", "#ffffff"])
        t.pintar(circulo(cx, 12.2, 1.1), "#1b1208")
        t.ponto(int(cx) - 1, 11, hexa("#ffffff"))
    t.pintar({(16, 13), (15, 14), (16, 14), (16, 15)}, "#d9822f")
    t.pintar({(12, 22), (13, 22), (19, 22), (20, 22)}, "#d9822f")
    t.brilho(5, 5, "#fff4cf")


FORMAS.update({
    "bibMarcas": bib_marcas, "bibNotas": bib_notas, "bibAbertos": bib_abertos, "bibConcluidos": bib_concluidos,
    "bibTempo": bib_tempo, "bibDias": bib_dias, "secreta-coruja-biblioteca": coruja_biblioteca,
})


# ================= Emblemas novos (23/11/2026): marcos de 5 a 9 mil, fogo, cronograma, mão, TEOT, bancas =================
# Pedido do Tales: o acervo passou de 9 mil questões e há quem já tenha feito 5 mil. Nível novo
# "mítico" (acima do lendário): brasa carmim e ouro, com aura prismática. Mesmo RPG medieval.
METAIS["mitico"] = ["#2b0610", "#8a1238", "#e0475a", "#ffb26b", "#fff3c4"]
CHAMAS["mitico"] = ["#e11d48", "#fbbf24", "#fffbeb"]
RUNA["mitico"] = "#fff3c4"
PRISMA = ["#ff7a45", "#ffd36b", "#7ee0c3", "#8fb8ff", "#d59bff", "#ff8ad0"]
FERRO = ["#111418", "#2f353b", "#4b535b", "#7a848d", "#c3cad1"]
DIGITOS.update({
    "1": ["010", "110", "010", "010", "111"], "2": ["111", "001", "111", "100", "111"], "3": ["111", "001", "111", "001", "111"],
    "4": ["101", "101", "111", "001", "001"], "5": ["111", "100", "111", "001", "111"], "K": ["101", "110", "100", "110", "101"],
})


def aura_prisma(t: Tela) -> None:
    """Aura do mítico: o contorno de fora troca de cor conforme o ângulo, como um arco-íris."""
    cheio = {(x, y) for y in range(N) for x in range(N) if t.px[y][x] is not None}
    for raio, alfa in ((1, 190), (2, 90)):
        borda = set()
        for (x, y) in cheio:
            for dx in range(-raio, raio + 1):
                for dy in range(-raio, raio + 1):
                    v = (x + dx, y + dy)
                    if v not in cheio and 0 <= v[0] < N and 0 <= v[1] < N and abs(dx) + abs(dy) <= raio + 1:
                        borda.add(v)
        for (x, y) in borda:
            if t.px[y][x] is None:
                ang = (math.degrees(math.atan2(y + 0.5 - 16, x + 0.5 - 16)) + 360) % 360
                t.ponto(x, y, hexa(PRISMA[int(ang // 60) % 6], alfa))
        cheio |= borda


def raios_sol(t: Tela, cx: float, cy: float, r0: float, r1: float, n: int, cores: tuple[str, str]) -> None:
    for i in range(n):
        a = 2 * math.pi * i / n - math.pi / 2
        t.pintar(linha(cx + math.cos(a) * r0, cy + math.sin(a) * r0, cx + math.cos(a) * r1, cy + math.sin(a) * r1, 1.2 if i % 2 == 0 else 0.6), cores[i % 2])


def asas(t: Tela, rampa: list[str], cy: float = 17, escala: float = 1.0) -> None:
    asa = poligono([(12, cy), (12 - 11 * escala, cy - 9 * escala), (12 - 9.5 * escala, cy - 4 * escala), (12 - 12 * escala, cy - 2 * escala),
                    (12 - 8 * escala, cy + 2 * escala), (12 - 10 * escala, cy + 5 * escala), (12 - 3 * escala, cy + 6 * escala), (12, cy + 4)])
    t.camada(asa, rampa)
    t.camada({(N - 1 - x, y) for (x, y) in asa}, rampa)
    for k in range(3):
        y = cy - 4 + k * 3.5
        t.pintar(linha(12 - 9 * escala, y - 1, 11, y + 1, 0.5), rampa[1])
        t.pintar(linha(19 + 9 * escala, y - 1, 20, y + 1, 0.5), rampa[1])


def coroa_pequena(t: Tela, cx: float, y: float, rampa: list[str], larg: float = 9, joia: str = "#d33a3a") -> None:
    m = larg / 2
    t.camada(poligono([(cx - m, y + 5), (cx - m, y), (cx - m / 2, y + 2.5), (cx, y - 1), (cx + m / 2, y + 2.5), (cx + m, y), (cx + m, y + 5)]), rampa)
    t.pintar(circulo(cx, y + 3.2, 1.1), joia)


def marco_grande(t: Tela, nivel: str, degrau: int) -> None:
    """Questões de 5 a 9 mil: a medalha que ganha louros, coroa, asas, sol e gemas a cada mil."""
    k = max(0, degrau - 8)
    if k >= 3:
        raios_sol(t, 16, 18, 9, 15.5, 16, ("#ffd36b", "#ff7a45"))
    if k >= 2:
        asas(t, METAIS["ouro"] if k == 2 else ["#2b0610", "#b45309", "#fbbf24", "#fde68a", "#fffbeb"], 18, 1.05)
    fita = ("#7b3fa0", "#b3423a", "#c2417a", "#1f7a4d", "#2b5fa8")[k]
    escura = _hex(misturar(hexa(fita), hexa("#000000"), 0.45))
    t.camada(poligono([(9, 1), (13, 1), (16, 10), (12, 10)]), [escura, escura, fita, fita, fita])
    t.camada(poligono([(19, 1), (23, 1), (20, 10), (16, 10)]), [escura, escura, fita, fita, fita])
    if k <= 1:
        louros(t, 16, 19, 11.5)
    t.camada(circulo(16, 19, 9.5), METAIS[nivel])
    t.camada(circulo(16, 19, 6.8), METAIS[nivel], contorno=False)
    t.pintar(circulo(16, 19, 6.8) - circulo(16, 19, 6.0), METAIS[nivel][1])
    texto_pixel(t, f"{5 + k}K", 13, 17, "#fff8e6")
    if k >= 1:
        coroa_pequena(t, 16, 5.5, METAIS["ouro"], 10, ("#d33a3a", "#2b5fa8", "#1f7a4d", "#7b3fa0")[k - 1])
    if k >= 4:
        for i, (x, y) in enumerate(((5, 26), (27, 26), (16, 30), (3, 13), (29, 13))):
            t.camada(circulo(x, y, 1.6), ["#1c0633", PRISMA[i], PRISMA[i], "#ffffff", "#ffffff"])
    t.brilho(12, 15)


def escudo_mitico(t: Tela, nivel: str, degrau: int) -> None:
    """Acertos 6 mil: o escudo com asas e sol por trás."""
    raios_sol(t, 16, 16, 8, 15.5, 14, ("#ffd36b", "#ff7a45"))
    asas(t, METAIS["ouro"], 14, 0.9)
    forma = poligono([(7, 5), (25, 5), (25, 14), (22.5, 21), (16, 27.5), (9.5, 21), (7, 14)])
    t.camada(forma, METAIS[nivel])
    t.camada(poligono([(10, 8), (22, 8), (22, 14), (20, 19), (16, 23.5), (12, 19), (10, 14)]), ["#0b3a35", "#14655e", "#1f7a6d", "#2b9583", "#7fd3c2"], contorno=False)
    t.camada(linha(12, 14.5, 15, 18, 2.0) | linha(15, 18, 20.5, 11, 2.0), ["#0d3b1f", "#e8f7ee", "#ffffff", "#ffffff", "#ffffff"], contorno=False)
    coroa_pequena(t, 16, 0.5, METAIS["ouro"], 9, "#8fb8ff")


# ---- fogueira: sequências novas ----
def tocha_em(t: Tela, nivel: str, x0: float, y0: float, x1: float, y1: float) -> None:
    t.camada(linha(x0, y0, x1, y1, 2.2), MADEIRA)
    t.camada(circulo(x1, y1, 2.3), METAIS[nivel])
    chama_livre(t, nivel, x1, y1 - 1, 9, 7)


def seq_tochas_cruzadas(t: Tela, nivel: str, degrau: int) -> None:
    t.camada(poligono([(9, 22), (23, 22), (26, 30), (6, 30)]), PEDRA)
    t.pintar(retangulo(8, 25, 24, 25), PEDRA[1])
    tocha_em(t, nivel, 23, 28, 10, 13)
    tocha_em(t, nivel, 9, 28, 22, 13)
    t.camada(poligono([(13, 22), (16, 18.5), (19, 22), (16, 25.5)]), METAIS["ouro"])


def seq_pira(t: Tela, nivel: str, degrau: int) -> None:
    t.camada(retangulo(9, 26, 22, 30), PEDRA)
    t.camada(retangulo(11, 19, 20, 26), PEDRA)
    for x in (11, 15, 19):
        t.pintar(retangulo(x, 22, x, 22), PEDRA[1])
    t.camada(poligono([(5, 14), (27, 14), (23, 20), (9, 20)]), METAIS[nivel])
    t.pintar(retangulo(7, 15, 25, 15), METAIS[nivel][4])
    for x in (8, 13, 18, 23):
        t.camada(circulo(x + 0.5, 17.5, 1.1), VERMELHO, contorno=False)
    chama_livre(t, nivel, 16, 15, 14, 18)
    for (x, y) in ((6, 5), (26, 7), (21, 2)):
        t.camada(circulo(x, y, 1.0), LAVA, contorno=False)


def seq_coroa_chamas(t: Tela, nivel: str, degrau: int) -> None:
    for cx, h in ((7, 10), (16, 15), (25, 10)):
        chama_livre(t, nivel, cx, 18, h, 7)
    corpo = poligono([(4, 14), (10, 20), (16, 12), (22, 20), (28, 14), (26, 28), (6, 28)])
    t.camada(corpo, METAIS["ouro"])
    t.camada(retangulo(6, 24, 26, 28), METAIS["ouro"])
    for i, x in enumerate((10, 16, 22)):
        t.camada(circulo(x + 0.5, 26, 1.6), [METAIS["esmeralda"], AZUL, VERMELHO][i % 3][:1] + [METAIS["esmeralda"], AZUL, VERMELHO][i % 3][1:], contorno=False)
    t.brilho(12, 19)


def seq_sol(t: Tela, nivel: str, degrau: int) -> None:
    """500 dias: o sol que não se põe, com raios de chama."""
    externa, meio, nucleo = CHAMAS[nivel]
    for i in range(12):
        a = 2 * math.pi * i / 12
        cx, cy = 16 + math.cos(a) * 11, 16 + math.sin(a) * 11
        ponta = (16 + math.cos(a) * 15.5, 16 + math.sin(a) * 15.5)
        lado = (math.cos(a + math.pi / 2) * 2.4, math.sin(a + math.pi / 2) * 2.4)
        t.camada(poligono([(cx + lado[0], cy + lado[1]), ponta, (cx - lado[0], cy - lado[1])]), [externa, externa, meio, nucleo, nucleo], contorno=False)
    t.camada(circulo(16, 16, 10.5), METAIS[nivel])
    t.camada(circulo(16, 16, 7.5), ["#7a1d0c", "#e2491d", "#fbbf24", "#fde68a", "#fffbeb"], contorno=False)
    chama_livre(t, nivel, 16, 21, 11, 9)
    texto_pixel(t, "500", 10, 23, "#fff3c4") if False else None
    t.brilho(12, 11)


def seq_imortal(t: Tela, nivel: str, degrau: int) -> None:
    """730 dias: o cálice com a chama de três cores que nunca apagou, entre asas."""
    asas(t, METAIS["mitico"], 15, 1.0)
    t.camada(poligono([(9, 14), (23, 14), (21, 20), (17.5, 22), (14.5, 22), (11, 20)]), METAIS["ouro"])
    t.camada(retangulo(14, 22, 17, 26) | poligono([(9, 30), (23, 30), (20, 26), (12, 26)]), METAIS["ouro"])
    for (x, c) in ((12, "#8fb8ff"), (16, "#e0475a"), (20, "#7ee0c3")):
        t.camada(circulo(x + 0.5, 17, 1.3), [c, c, c, "#ffffff", "#ffffff"], contorno=False)
    chama_livre(t, "lendario", 16, 14, 13, 13)
    chama_livre(t, "mitico", 16, 14, 10, 9)
    chama_livre(t, "esmeralda", 16, 14, 5, 4)
    t.pintar(retangulo(10, 14, 22, 14), "#fff4cf")


# ---- fogueira recorde: o braseiro de ferro, cada vez mais nobre ----
def braseiro(t: Tela, nivel: str, degrau: int) -> None:
    if degrau >= 2:
        asas(t, METAIS[nivel], 19, 0.85)
    t.camada(linha(10, 22, 7, 30, 1.6) | linha(22, 22, 25, 30, 1.6) | linha(16, 22, 16, 30, 1.6), FERRO)
    if degrau >= 1:
        t.camada(retangulo(5, 29, 27, 31), PEDRA)
    chama_livre(t, nivel, 16, 15, 9 + degrau * 2, 12 + degrau)
    t.camada(poligono([(5, 14), (27, 14), (24, 21), (19, 23), (13, 23), (8, 21)]), METAIS[nivel])
    t.pintar(retangulo(6, 15, 26, 15), METAIS[nivel][4])
    for x in (9, 13, 17, 21):
        t.pintar(retangulo(x, 18, x + 1, 19), METAIS[nivel][1])
    t.camada(circulo(16, 18.5, 1.8), VERMELHO if degrau < 3 else ["#1c0633", "#8448cf", "#b98cf0", "#f3e6ff", "#ffffff"])
    if degrau >= 3:
        coroa_pequena(t, 16, 1, METAIS["ouro"], 8, "#7ee0c3")


# ---- labareda: a lareira de pedra com uma, duas, três chamas; no topo, os chifres do dragão ----
def lareira(t: Tela, nivel: str, degrau: int) -> None:
    arco = retangulo(3, 6, 28, 30) - (circulo(16, 15, 9) | retangulo(7, 15, 24, 28))
    t.camada(arco, PEDRA)
    for (x, y) in ((5, 10), (26, 12), (5, 20), (26, 22), (9, 7), (22, 7)):
        t.pintar(retangulo(x - 1, y, x + 1, y), PEDRA[1])
    t.pintar(circulo(16, 15, 9) & retangulo(7, 6, 24, 15) | retangulo(7, 15, 24, 28), "#1a0f0a")
    t.camada(retangulo(8, 25, 23, 27), MADEIRA)
    chamas = [(16, 14, 11)] if degrau == 0 else [(12.5, 12, 8), (19.5, 12, 8)] if degrau == 1 else [(11, 10, 7), (16, 15, 9), (21, 10, 7)]
    for (cx, h, l) in chamas:
        chama_livre(t, nivel, cx, 25, h, l)
    t.camada(retangulo(2, 4, 29, 6), METAIS[nivel])
    if degrau >= 3:
        for lado in (-1, 1):
            t.camada(poligono([(16 + lado * 8, 4), (16 + lado * 13, -1), (16 + lado * 11, 4)]), METAIS["lendario"])
        t.camada(circulo(16, 3, 2), ["#3b0a05", "#9a1c0c", "#e2491d", "#fb923c", "#fde68a"])


# ---- cronograma: bússola e as sete velas ----
def bussola(t: Tela, nivel: str, degrau: int) -> None:
    if degrau >= 4:
        t.camada(estrela_forma(16, 3.2, 3.2, 1.2), ["#3d2804", "#fff4cf", "#ffffff", "#ffffff", "#ffffff"])
    t.camada(circulo(16, 17, 13), METAIS[nivel])
    t.camada(circulo(16, 17, 10.5), PERGAMINHO, contorno=False)
    if degrau >= 1:
        for i in range(16):
            a = 2 * math.pi * i / 16
            t.ponto(int(16 + math.cos(a) * 9.5), int(17 + math.sin(a) * 9.5), hexa(PERGAMINHO[0]))
    if degrau >= 2:
        diag = poligono([(16, 17), (22, 11), (17.5, 17.5)]) | poligono([(16, 17), (10, 23), (14.5, 16.5)]) | poligono([(16, 17), (22, 23), (16.5, 18.5)]) | poligono([(16, 17), (10, 11), (15.5, 15.5)])
        t.pintar(diag, METAIS[nivel][1])
    t.camada(poligono([(16, 7.5), (18, 16), (16, 17), (14, 16)]), VERMELHO, contorno=False)
    t.camada(poligono([(16, 26.5), (18, 18), (16, 17), (14, 18)]), FERRO, contorno=False)
    t.pintar(poligono([(6.5, 17), (15, 15.5), (15, 18.5)]) | poligono([(25.5, 17), (17, 15.5), (17, 18.5)]), PERGAMINHO[0])
    t.camada(circulo(16, 17, 1.6), METAIS["ouro"], contorno=False)
    t.camada(retangulo(14, 2 if degrau < 4 else 5, 17, 4 if degrau < 4 else 6), METAIS[nivel])
    if degrau >= 3:
        for (x, y) in ((3, 17), (29, 17), (16, 30)):
            t.camada(circulo(x, y, 1.5), METAIS["esmeralda"] if nivel != "lendario" else ["#1c0633", "#8448cf", "#b98cf0", "#f3e6ff", "#ffffff"])
    t.brilho(10, 12)


def sete_velas(t: Tela, nivel: str, degrau: int) -> None:
    alturas = [9, 11, 13, 15, 13, 11, 9]
    t.camada(retangulo(2, 25, 29, 27), METAIS[nivel])
    t.camada(poligono([(8, 27), (24, 27), (21, 31), (11, 31)]), METAIS[nivel])
    for i, h in enumerate(alturas):
        x = 3 + i * 4
        t.camada(retangulo(x, 25 - h, x + 2, 24), CREME)
        t.pintar(retangulo(x, 25 - h, x + 2, 25 - h), "#fff3d6")
        chama_livre(t, nivel, x + 1.5, 25 - h, 5 + (1 if degrau >= 2 else 0), 3.6)
    if degrau >= 1:
        for x in (4, 16, 28):
            t.camada(circulo(x, 26, 1.1), VERMELHO if degrau < 3 else ["#1c0633", "#8448cf", "#b98cf0", "#f3e6ff", "#ffffff"], contorno=False)
    if degrau >= 3:
        t.camada(circulo(16, 3, 2.6), METAIS["ouro"])
        t.pintar(linha(16, 3, 16, 1.5, 0.4) | linha(16, 3, 17.3, 3, 0.4), "#3d2804")


# ---- biblioteca: os níveis novos dos abertos e dos concluídos ----
def bib_abertos_grande(t: Tela, nivel: str, degrau: int) -> None:
    """25, 75 e 150 resumos abertos: o tomo no atril, as páginas voando e as runas acesas."""
    k = degrau - 2
    t.camada(poligono([(13, 22), (19, 22), (21, 30), (11, 30)]), MADEIRA)
    t.camada(poligono([(3, 15), (16, 18), (29, 15), (27, 24), (16, 26), (5, 24)]), VERDE_TOMO)
    t.camada(poligono([(5, 13), (15.5, 15.5), (15.5, 23.5), (6, 21.5)]), CREME)
    t.camada(poligono([(16.5, 15.5), (27, 13), (26, 21.5), (16.5, 23.5)]), CREME)
    for j in range(3):
        y = 17 + j * 2
        t.pintar(linha(7, y - 1, 14, y + 0.4, 0.5), "#b39465")
        t.pintar(linha(18, y + 0.4, 25, y - 1, 0.5), "#b39465")
    folhas = [(7, 6), (23, 4)] if k == 0 else [(6, 7), (14, 3), (24, 5)] if k == 1 else [(4, 8), (10, 3), (20, 2), (27, 7)]
    for i, (x, y) in enumerate(folhas):
        t.camada(poligono([(x, y), (x + 4, y - 1), (x + 5, y + 3), (x + 1, y + 4)]), CREME)
    if k >= 1:
        t.camada(circulo(16, 10, 2.5), METAIS[nivel])
    if k >= 2:
        runas(t, nivel, [(9, 12), (23, 11), (16, 6)])
    fita_marcador(t, 15, 24, 30, VERMELHO)


def bib_estante(t: Tela, nivel: str, degrau: int) -> None:
    """20, 50 e 120 resumos concluídos: estante cheia, torre de tomos e a grande biblioteca."""
    k = degrau - 3
    prateleiras = 2 + k if k < 2 else 3
    topo = 30 - prateleiras * 8
    if k == 2:
        t.camada(poligono([(2, 8), (16, 0), (30, 8)]), METAIS[nivel])
        t.camada(retangulo(2, 8, 4, 30) | retangulo(27, 8, 29, 30), PEDRA)
    x0, x1 = (5, 26) if k == 2 else (4, 27)
    t.camada(retangulo(x0, topo, x1, 30), MADEIRA)
    for p in range(prateleiras):
        base = 29 - p * 8
        t.pintar(retangulo(x0 + 1, base - 6, x1 - 1, base), "#2a1608")
        x = x0 + 1
        i = p * 3
        while x + 2 <= x1 - 1:
            larg = 2 if (i % 3) else 3
            h = (6, 5, 6, 4, 5)[i % 5]
            t.camada(retangulo(x, base - h + 1, min(x + larg - 1, x1 - 1), base), LOMBADAS[i % len(LOMBADAS)], contorno=False)
            t.ponto(x, base - h + 2, hexa("#e2ad45"))
            x += larg
            i += 1
        t.pintar(retangulo(x0, base + 1 if base + 1 <= 30 else 30, x1, base + 1 if base + 1 <= 30 else 30), MADEIRA[3])
    if k >= 1:
        t.camada(estrela_forma(16, topo - 3, 3.2, 1.3), METAIS["ouro"])
    t.brilho(x0 + 2, topo + 2)


# ---- mão: a manopla de armadura ----
def manopla(t: Tela, nivel: str, degrau: int, cx: float = 16, cy: float = 0, escala: float = 1.0) -> None:
    def p(x: float, y: float) -> tuple[float, float]:
        return (cx + (x - 16) * escala, cy + y * escala)
    rampa = METAIS[nivel]
    t.camada(poligono([p(10, 24), p(22, 24), p(23, 31), p(9, 31)]), rampa)
    t.camada(poligono([p(9, 14), p(23, 14), p(24, 21), p(22, 25), p(10, 25), p(8, 20)]), rampa)
    for i, (x, topo) in enumerate(((10, 6), (13.5, 3.5), (17, 3), (20.5, 5))):
        t.camada(poligono([p(x - 1.5, 15), p(x - 1.5, topo + 1), p(x, topo), p(x + 1.5, topo + 1), p(x + 1.5, 15)]), rampa)
        for y in (topo + 3, topo + 6, topo + 9):
            if y < 14:
                t.pintar(linha(*p(x - 1.2, y), *p(x + 1.2, y), 0.4), rampa[1])
    t.camada(poligono([p(8, 19), p(4, 13), p(5, 11), p(9, 15)]), rampa)
    t.pintar(linha(*p(10, 26.5), *p(22, 26.5), 0.5), rampa[4])
    t.pintar(linha(*p(10, 29), *p(22, 29), 0.5), rampa[1])


def mao_manopla(t: Tela, nivel: str, degrau: int) -> None:
    if degrau >= 2:
        raios_sol(t, 16, 14, 9, 15, 12, ("#fde68a", "#f5cd6b"))
    manopla(t, nivel, degrau)
    joia = [VERMELHO, METAIS["esmeralda"], ["#1c0633", "#8448cf", "#b98cf0", "#f3e6ff", "#ffffff"]][min(degrau, 2)]
    t.camada(circulo(16, 19.5, 2.2), joia)
    if degrau >= 2:
        coroa_pequena(t, 16, 26, METAIS["ouro"], 8, "#7ee0c3") if False else runas(t, nivel, [(5, 6), (27, 9)])
    t.brilho(11, 16)


def mao_de_ouro(t: Tela, nivel: str, degrau: int) -> None:
    raios_sol(t, 16, 14, 8, 15.5, 16, ("#fde68a", "#fbbf24"))
    manopla(t, "ouro", 0)
    t.camada(circulo(16, 19.5, 2.2), METAIS["esmeralda"])
    t.brilho(12, 8)
    t.brilho(22, 12)


def escudo_mao(t: Tela, nivel: str, degrau: int) -> None:
    """Simulados da mão: o escudo do cavaleiro com a manopla; espada, asas e coroa a cada nível."""
    if degrau >= 2:
        asas(t, METAIS[nivel], 14, 0.95)
    if degrau >= 1:
        t.camada(linha(5, 28, 27, 4, 1.8), METAIS["prata"])
        t.camada(linha(8, 21, 12, 25, 1.6), METAIS["ouro"])
    forma = poligono([(6, 6), (26, 6), (26, 16), (23, 23), (16, 30), (9, 23), (6, 16)])
    t.camada(forma, METAIS[nivel])
    t.camada(poligono([(9, 9), (23, 9), (23, 16), (20.5, 21.5), (16, 26.5), (11.5, 21.5), (9, 16)]), ["#2a0d08", "#5e1d12", "#8a2f1c", "#b4513a", "#e08b6f"], contorno=False)
    manopla(t, "prata" if nivel != "prata" else "ouro", 0, 16, 7.5, 0.55)
    if degrau >= 3:
        coroa_pequena(t, 16, 0, METAIS["ouro"], 10, "#7ee0c3")


# ---- TEOT: o tomo do título com o lacre ----
def tomo_titulo(t: Tela, nivel: str, degrau: int) -> None:
    if degrau >= 3:
        raios_sol(t, 16, 15, 9, 15.5, 12, ("#e9c8ff", "#b98cf0"))
    t.camada(poligono([(5, 9), (25, 6), (27, 26), (7, 29)]), ["#1a0b2e", "#3b1d6e", "#5b2fa0", "#7c4dc4", "#c4a7f0"] if degrau >= 2 else COURO)
    t.camada(poligono([(25, 6), (28, 8), (29.5, 27.5), (27, 26)]), CREME)
    for (x, y) in ((6, 10), (24, 7), (8, 27), (26, 25)):
        t.camada(retangulo(x - 1, y - 1, x + 1, y + 1), METAIS[nivel], contorno=False)
    t.pintar(linha(8, 12, 24, 9.5, 0.6) | linha(9.5, 25, 25, 23, 0.6), METAIS[nivel][3])
    t.camada(circulo(16.5, 17.5, 4.5), VERMELHO)
    t.pintar(retangulo(15, 15, 18, 15) | retangulo(16, 15, 17, 20), "#ffd2c9")
    t.camada(poligono([(14, 21), (13, 27), (15, 25.5), (16, 28), (17, 21)]), VERMELHO)
    if degrau >= 1:
        t.camada(retangulo(1, 22, 3, 29), CREME)
        chama_livre(t, "ouro", 2, 22, 5, 3)
    if degrau >= 2:
        t.camada(linha(22, 2, 28, 0, 1.2) | linha(22, 2, 25, 6, 0.8), PERGAMINHO)
    if degrau >= 3:
        runas(t, nivel, [(3, 4), (29, 30)])


# ---- bancas: o mapa com as bandeirinhas fincadas ----
def mapa_bandeiras(t: Tela, nivel: str, degrau: int) -> None:
    t.camada(poligono([(2, 7), (11, 5), (21, 8), (30, 6), (30, 27), (21, 29), (11, 26), (2, 28)]), PERGAMINHO)
    t.pintar(linha(11, 5.5, 11, 25.5, 0.5) | linha(21, 8.5, 21, 28.5, 0.5), PERGAMINHO[1])
    terra = poligono([(9, 10), (19, 9), (25, 13), (23, 20), (18, 24), (14, 22), (10, 17)])
    t.camada(terra, ["#173d12", "#2f6b22", "#4f9a35", "#86c95a", "#d4f5b0"], contorno=False)
    rota = [(5, 23), (9, 20), (12, 21), (15, 17), (19, 16), (22, 12), (26, 10)]
    for (a, b) in zip(rota, rota[1:]):
        for s in range(0, 4, 2):
            x = a[0] + (b[0] - a[0]) * s / 4
            y = a[1] + (b[1] - a[1]) * s / 4
            t.ponto(int(x), int(y), hexa("#7a2e1c"))
    cores = ["#d33a3a", "#2b5fa8", "#c9952f", "#7b3fa0", "#1f7a4d"]
    pontos = [(5, 23), (15, 17), (26, 10), (11, 13), (21, 21)][: 2 + degrau]
    for i, (x, y) in enumerate(pontos):
        t.pintar(linha(x, y, x, y - 7, 0.5), "#3a2410")
        t.camada(poligono([(x + 0.5, y - 7), (x + 5, y - 5.5), (x + 0.5, y - 4)]), [cores[i], cores[i], cores[i], "#ffffff", "#ffffff"])
    t.camada(circulo(5, 23, 1.2), METAIS[nivel], contorno=False)
    if degrau >= 3:
        t.camada(estrela_forma(27, 25, 3, 1.2), METAIS["ouro"])


# ---- Zerou o Orto Questões: a coroa prismática na almofada ----
def zerou(t: Tela, nivel: str, degrau: int) -> None:
    raios_sol(t, 16, 15, 10, 15.5, 16, ("#ffd36b", "#ff8ad0"))
    t.camada(poligono([(3, 24), (8, 21), (24, 21), (29, 24), (26, 29), (6, 29)]), VERMELHO)
    for (x, y) in ((4, 27), (28, 27)):
        t.camada(circulo(x, y, 1.3), METAIS["ouro"], contorno=False)
    corpo = poligono([(5, 9), (10, 15), (16, 5), (22, 15), (27, 9), (25, 22), (7, 22)])
    t.camada(corpo, METAIS["ouro"])
    t.camada(retangulo(7, 19, 25, 22), METAIS["ouro"])
    for (x, y) in ((5, 8), (16, 4), (27, 8)):
        t.camada(circulo(x + 0.5, y + 0.5, 1.8), ["#1c0633", "#fff3c4", "#ffffff", "#ffffff", "#ffffff"])
    for i, x in enumerate((9, 13, 16, 19, 23)):
        t.camada(circulo(x + 0.5, 20.5, 1.2), [PRISMA[i], PRISMA[i], PRISMA[i], "#ffffff", "#ffffff"], contorno=False)
    t.camada(circulo(16, 14, 2.4), ["#1c0633", "#8448cf", "#d59bff", "#f3e6ff", "#ffffff"])
    t.brilho(11, 12)


FORMAS.update({
    "questoes-5000": marco_grande, "questoes-6000": marco_grande, "questoes-7000": marco_grande,
    "questoes-8000": marco_grande, "questoes-9000": marco_grande, "acertos-6000": escudo_mitico,
    "sequencia-21": seq_tochas_cruzadas, "sequencia-150": seq_pira, "sequencia-250": seq_coroa_chamas,
    "sequencia-500": seq_sol, "sequencia-730": seq_imortal,
    "fogueiraRecorde": braseiro, "labareda": lareira, "cronogramaDias": bussola, "semanaPerfeita": sete_velas,
    "bib-abertos-25": bib_abertos_grande, "bib-abertos-75": bib_abertos_grande, "bib-abertos-150": bib_abertos_grande,
    "bib-concluidos-20": bib_estante, "bib-concluidos-50": bib_estante, "bib-concluidos-120": bib_estante,
    "mao": mao_manopla, "simuladosMao": escudo_mao, "teot": tomo_titulo, "bancas": mapa_bandeiras,
    "chefe-zerou": zerou, "secreta-mao-de-ouro": mao_de_ouro,
})



# ---- vídeos (01/12/2026): a claquete, a tela com o play e a pipoca da madrugada ----
TINTA_CLAQUETE = ["#05080a", "#1b2328", "#2c3a40", "#4f626c", "#a9bac2"]


def vid_capitulos(t: Tela, nivel: str, degrau: int) -> None:
    """Capítulos vistos: a claquete aberta, com as listras no metal do nível; cada degrau acende mais um quadradinho."""
    # Base da claquete.
    t.camada(retangulo(4, 14, 27, 28), TINTA_CLAQUETE)
    for k in range(3):
        t.pintar(retangulo(7, 18 + k * 3, 24, 18 + k * 3), "#a9bac2")
    # Quadradinhos de capítulo (1, 2, 3, 4 conforme o degrau) no canto da base.
    for k in range(degrau + 1):
        t.camada(retangulo(7 + k * 5, 25, 9 + k * 5, 26), METAIS[nivel], contorno=False)
    # A régua de cima, aberta em diagonal, com as listras no metal do nível.
    regua = poligono([(4, 12), (26, 4), (27.5, 8), (5.5, 16)])
    t.camada(regua, TINTA_CLAQUETE)
    for k in range(4):
        x = 8 + k * 5
        t.pintar(poligono([(x, 10.5 - k * 1.8), (x + 2.5, 9.6 - k * 1.8), (x + 3.5, 12.2 - k * 1.8), (x + 1, 13.1 - k * 1.8)]), METAIS[nivel][3])
    t.camada(circulo(5, 14, 1.6), METAIS[nivel])
    t.brilho(27, 15, "#fff4cf")


def vid_completos(t: Tela, nivel: str, degrau: int) -> None:
    """Vídeos inteiros: a telinha de madeira com o play dourado; cada degrau ganha mais uma estrela em cima."""
    t.camada(retangulo(3, 7, 28, 24), MADEIRA)
    t.camada(retangulo(5, 9, 26, 22), ["#062a24", "#0d5247", "#14655e", "#2f9a86", "#9fe3d2"], contorno=False)
    t.camada(poligono([(13, 11.5), (21, 15.5), (13, 19.5)]), METAIS["ouro"])
    # Pé da tela.
    t.camada(poligono([(13, 25), (19, 25), (21, 29), (11, 29)]), MADEIRA)
    for k in range((1, 2, 3)[min(degrau, 2)]):
        t.camada(estrela_forma(8 + k * 8, 3.5, 3, 1.2), METAIS[nivel])
    t.brilho(6, 10, "#d2fbef")


def pipoca_madrugada(t: Tela, nivel: str, degrau: int) -> None:
    """Secreta: o balde de pipoca listrado debaixo da lua crescente."""
    t.camada(circulo(24.5, 6.5, 4.6), ["#4a3f2c", "#e9dfc6", "#f6ebc8", "#fff8e6", "#ffffff"])
    for (x, y) in circulo(26.8, 5.0, 3.7):
        t.px[y][x] = None
    for (cx, cy) in ((9, 11), (13, 9), (17, 10), (21, 12), (11, 14), (15, 13), (19, 14)):
        t.camada(circulo(cx, cy, 2.6), CREME)
        t.ponto(int(cx), int(cy) - 1, hexa("#fff4cf"))
    t.camada(poligono([(6, 15), (26, 15), (23.5, 29), (8.5, 29)]), ["#3a0f0f", "#8f1d1d", "#d33a3a", "#f07a6a", "#ffd2c9"])
    for k in range(3):
        x0 = 10 + k * 5
        t.pintar(poligono([(x0, 15.5), (x0 + 2.5, 15.5), (x0 + 1.8, 28.5), (x0 - 0.2, 28.5)]), "#fff3d6")
    t.brilho(5, 6, "#fff4cf")


FORMAS.update({"vidCapitulos": vid_capitulos, "vidCompletos": vid_completos, "secreta-pipoca-madrugada": pipoca_madrugada})


def desenhar(id_: str, familia: str, nivel: str, degrau: int) -> Tela:
    t = Tela()
    FORMAS.get(id_, FORMAS.get(familia, medalha))(t, nivel, degrau)
    if nivel in ("ouro", "esmeralda", "lendario", "mitico"):
        t.brilho(27, 4, "#fff4cf")
    if nivel in ("esmeralda", "lendario", "mitico"):
        t.brilho(4, 26, {"esmeralda": "#d2fbef", "lendario": "#f3e6ff"}.get(nivel, "#fff3c4"))
    if nivel == "lendario":
        t.aura("#b98cf0")
    if nivel == "mitico":
        aura_prisma(t)
    return t


def gravar_png(caminho: Path, t: Tela, escala: int = 4) -> None:
    largura = N * escala
    dados = bytearray()
    for linha_ in t.px:
        bruta = b"".join(bytes(p if p is not None else (0, 0, 0, 0)) * escala for p in linha_)
        for _ in range(escala):
            dados += b"\x00" + bruta

    def bloco(tipo: bytes, conteudo: bytes) -> bytes:
        return struct.pack(">I", len(conteudo)) + tipo + conteudo + struct.pack(">I", zlib.crc32(tipo + conteudo) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n" + bloco(b"IHDR", struct.pack(">IIBBBBB", largura, largura, 8, 6, 0, 0, 0))
    png += bloco(b"IDAT", zlib.compress(bytes(dados), 9)) + bloco(b"IEND", b"")
    caminho.write_bytes(png)


def catalogo() -> list[tuple[str, str, str]]:
    """(id, família, nível) de cada emblema, lidos de src/estado/conquistas.ts."""
    texto = CATALOGO.read_text(encoding="utf-8")
    saida = []
    for bloco in re.finditer(r"familia\('([a-zA-Z]+)', '[a-zA-Z0-9]+', \[(.*?)\](?:, true)?\)", texto, re.S):
        for m in re.finditer(r"\['([a-z0-9-]+)', [\d]+, '[^']*', '[^']*', '([a-z]+)'", bloco.group(2)):
            saida.append((m.group(1), bloco.group(1), m.group(2)))
    return saida


def main() -> None:
    PASTA.mkdir(parents=True, exist_ok=True)
    degraus: dict[str, int] = {}
    gerados = 0
    for id_, familia, nivel in catalogo():
        degrau = degraus.get(familia, 0)
        degraus[familia] = degrau + 1
        if id_ in ARTE_PROPRIA:
            continue
        gravar_png(PASTA / f"{id_}.png", desenhar(id_, familia, nivel, degrau))
        gerados += 1
    for lugar, nivel in ((1, "ouro"), (2, "prata"), (3, "bronze")):
        if f"podio-{lugar}" not in ARTE_PROPRIA:
            t = Tela()
            coroa(t, nivel, lugar)
            gravar_png(PASTA / f"podio-{lugar}.png", t)
    ids = sorted(p.stem for p in PASTA.glob("*.png"))
    corpo = "".join(f"  '{i}',\n" for i in ids)
    texto = LISTA.read_text(encoding="utf-8")
    texto = re.sub(r"new Set<string>\(\[\n.*?\]\)", f"new Set<string>([\n{corpo}])", texto, flags=re.S)
    LISTA.write_text(texto, encoding="utf-8")
    print(f"{gerados} emblemas desenhados; {len(ids)} com arte no total.")


if __name__ == "__main__":
    main()
