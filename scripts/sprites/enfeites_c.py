"""Enfeites animados HD-2D, lote C (09/12/2026): o mostrador de andar de um elevador antigo, para as cenas dos vídeos
(subir de nível, etapas, "em que andar você está") e, depois, outras partes do site.

O mesmo formato dos lotes A e B: 16 quadros de 48 x 48 numa linha (768 x 48), 8 qps, fundo transparente, contorno
escuro de 1 px, luz de cima e da esquerda, 5 a 7 tons por material. As ferramentas de pintura (rampas, normais, o
Quadro com o contorno e a borda escura entre peças, halo em degraus) vêm de enfeites_a.py, para os três lotes saírem
da mesma mão.

O objeto: uma placa de nogueira em arco, com o bico de latão em leque no alto; dentro, o mostrador semicircular de
marfim com o aro de latão de contas, raios gravados, um filete interno e quatro losangos (os quatro andares, sem número
nenhum), pontinhos entre eles; o ponteiro de aço azulado com a ponta em losango e o contrapeso em argola, girando num
eixo de latão; o vidro abaulado com o reflexo; embaixo, a chapa de latão com filete gravado, dois parafusos de fenda e
a luzinha de âmbar num aro de latão, que acende quando o elevador chega (e o halo esquenta o latão e a madeira).

  elevador     o ponteiro sai do primeiro andar, sobe até o quarto (passa pelos losangos, que brilham quando ele passa),
               chega com um tranco (passa um pouco e volta), a luz acende; depois desce de volta ao primeiro, onde a
               luz acende de novo. Laço sem emenda.
  elevador-1   parado no primeiro andar, a luz pulsando devagar
  elevador-2   parado no segundo andar, a luz pulsando devagar
  elevador-3   parado no terceiro andar, a luz pulsando devagar
  elevador-4   parado no quarto andar, a luz pulsando devagar

Saída: public/pixel/enfeites/<nome>.png e public/pixel/enfeites/enfeites-c.json.
Prévia ampliada 5x sobre creme e sobre escuro: python3 scripts/sprites/enfeites_c.py --previa PASTA
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from enfeites_a import (FPS, LATAO, MARFIM, NOGUEIRA, NQ, AZULADO, GRAO_A, GRAO_B, MANCHA, Q, SAL, SAIDA,  # noqa: E402
                        X, Y, Quadro, anel, elipse, halo, ilumina, norm, rampa, segmento, tom, caixa)

# O âmbar da luzinha (vidro lapidado), do apagado ao aceso
AMBAR = rampa((46, 14, 8), (86, 30, 10), (138, 58, 14), (192, 98, 24), (236, 150, 44), (255, 206, 104), (255, 246, 206))
LUZ_QUENTE = (255, 196, 96)

PX, PY = 24.0, 28.0                     # o eixo do ponteiro (centro do semicírculo)
R_FACE, R_ARO = 14.2, 17.4
R_MARCA = 11.6
ANG_ANDAR = [-62.0, -21.0, 21.0, 62.0]   # o ângulo de cada andar, em graus a partir da vertical (0 = para cima)


def no_pixel(x: float, y: float) -> tuple[float, float]:
    """Encaixa um ponto no centro do pixel mais perto (as marcas pequenas ficam nítidas)."""
    return math.floor(x) + 0.5, math.floor(y) + 0.5


def ang_de(p: float) -> float:
    """Ângulo (graus) do ponteiro para a posição p (0 = primeiro andar ... 3 = quarto, valores entre = no caminho)."""
    p = max(-0.3, min(3.3, p))
    i = int(min(2, max(0, math.floor(p))))
    t = p - i
    return ANG_ANDAR[i] + (ANG_ANDAR[i + 1] - ANG_ANDAR[i]) * t


def placa(qd: Quadro, luz: float) -> None:
    """A placa de nogueira em arco, com o chanfro em volta, o veio e o leque de latão no alto."""
    grao = 0.06 * np.sin(Y * 1.6 + 3.0 * GRAO_A) + 0.04 * GRAO_B
    cy_arco, r_arco = 25.0, 21.0
    rr = np.hypot(X - PX, Y - cy_arco)
    m = ((rr <= r_arco) & (Y < cy_arco)) | ((Y >= cy_arco) & (Y < 46) & (np.abs(X - PX) <= r_arco))
    # distância até a borda, para o chanfro de 2 px que pega luz em cima à esquerda
    d = np.where(Y < cy_arco, r_arco - rr, np.minimum(r_arco - np.abs(X - PX), 46 - Y))
    nx = np.where(Y < cy_arco, (X - PX) / np.maximum(rr, 1e-6), np.where(np.abs(X - PX) > 46 - Y - 0.0, 0, np.sign(X - PX)))
    ny = np.where(Y < cy_arco, (Y - cy_arco) / np.maximum(rr, 1e-6), np.where(np.abs(X - PX) > 46 - Y, 1, 0))
    nx = np.where((Y >= cy_arco) & (r_arco - np.abs(X - PX) < 46 - Y), np.sign(X - PX), nx)
    ny = np.where((Y >= cy_arco) & (r_arco - np.abs(X - PX) < 46 - Y), 0, ny)
    chanfro = d < 2.2
    n = norm(np.where(chanfro, nx * 0.8, 0), np.where(chanfro, ny * 0.8, 0), np.ones((Q, Q)))
    v = ilumina(n, 0.3) - 0.12 + grao + 0.05 * MANCHA - 0.1 * (SAL > 0.95) * ~chanfro
    # o rebaixo em volta do mostrador (a madeira faz sombra no latão)
    v = v - 0.18 * (np.abs(np.hypot(X - PX, Y - PY) - (R_ARO + 0.9)) < 0.7) * (Y < PY + 1) * ((X - PX) + (Y - PY) > -8)
    qd.pinta("placa", m, tom(NOGUEIRA, v), NOGUEIRA[0])
    # o friso entalhado do arco, 2 px para dentro do chanfro
    friso = (np.abs(rr - (r_arco - 2.6)) < 0.5) & (Y < cy_arco)
    qd.pinta("placa", friso & m, tom(NOGUEIRA, np.where(X < PX, 0.12, 0.62)), NOGUEIRA[0])
    # o leque de latão no alto: meio disco com raios, sobre o arco
    fx, fy = PX, 4.6
    m, nn = elipse(fx, fy, 4.6, 3.6)
    m &= Y < fy + 0.6
    raio = (np.floor((np.arctan2(Y - fy, X - fx) + math.pi) * 7 / math.pi) % 2 == 0)
    qd.pinta("leque", m, tom(LATAO, ilumina(nn, 0.12, esp=0.6, dureza=10) - 0.22 - 0.2 * raio), LATAO[0])
    m, nn = elipse(fx, fy + 0.6, 1.5, 1.3)
    qd.pinta("leque", m, tom(LATAO, ilumina(nn, 0.15, esp=0.8, dureza=6) - 0.1), LATAO[0])
    # a luz quente da lâmpada esquenta a madeira de baixo
    if luz > 0:
        dl = np.hypot(X - PX, (Y - 37.0) * 1.2)
        qd.mistura((dl < 14) & (Y > 30), LUZ_QUENTE, np.clip(1 - dl / 14, 0, 1) * 0.22 * luz)


def mostrador(qd: Quadro, ang: float, brilho_marca: list[float], reflexo: float) -> None:
    """O aro de latão de contas, a face de marfim com os raios gravados e as marcas, o ponteiro e o vidro."""
    rr = np.hypot(X - PX, Y - PY)
    th = np.degrees(np.arctan2(X - PX, -(Y - PY)))          # 0 = para cima, + = direita
    cima = Y < PY + 0.5
    # aro de latão
    m, nn = anel(PX, PY, R_FACE - 0.2, R_ARO)
    qd.pinta("aro", m & cima, tom(LATAO, ilumina(nn, 0.1, esp=0.7, dureza=14) - 0.16 + 0.04 * GRAO_B), LATAO[0])
    # as contas do aro (a cada 12 graus), cada uma com a sua luz
    for a in range(-84, 85, 12):
        cx = PX + (R_ARO - 1.5) * math.sin(math.radians(a))
        cy = PY - (R_ARO - 1.5) * math.cos(math.radians(a))
        m, nn = elipse(cx, cy, 0.95, 0.95)
        qd.pinta("contas", m & cima, tom(LATAO, ilumina(nn, 0.12, esp=0.9, dureza=6) - 0.08), LATAO[0], borda=False)
    # face de marfim: mais escura perto do aro embaixo à direita (o aro faz sombra), mancha de idade
    face = (rr < R_FACE) & cima
    vf = 0.92 - 0.5 * np.clip((rr - 11.8) / 2.4, 0, 1) * np.clip(((X - PX) + (Y - PY)) / 12 + 0.7, 0, 1) \
        - 0.07 * (MANCHA > 0.5) - 0.08 * (SAL > 0.97)
    # raios de sol gravados, saindo do eixo (a cada 9 graus, entre r 4 e 9)
    gravado = (np.abs(((th + 7.5) % 15) - 7.5) < 1.2) & (rr > 3.5) & (rr < 8.4)
    vf = vf - 0.1 * gravado
    qd.pinta("face", face, tom(MARFIM, vf, pontilhado=0.25), MARFIM[0])
    # o filete interno e a régua do arco (de onde saem as marcas)
    fil = (np.abs(rr - 9.0) < 0.5) & cima & (np.abs(th) < 64)
    qd.pinta("face", fil, (204, 180, 146), MARFIM[0])
    # um pontinho no meio entre um andar e outro
    for i in range(3):
        for t in (0.5,):
            a = ANG_ANDAR[i] + (ANG_ANDAR[i + 1] - ANG_ANDAR[i]) * t
            cx, cy = no_pixel(PX + R_MARCA * math.sin(math.radians(a)), PY - R_MARCA * math.cos(math.radians(a)))
            pt = (np.abs(X - cx) < 0.5) & (np.abs(Y - cy) < 0.5)
            qd.pinta("marcas", pt, (120, 86, 62), MARFIM[0], borda=False)
    # os quatro losangos dos andares: tinta escura com a quina clara; o que está aceso fica de latão brilhante
    for i, a in enumerate(ANG_ANDAR):
        cx, cy = no_pixel(PX + R_MARCA * math.sin(math.radians(a)), PY - R_MARCA * math.cos(math.radians(a)))
        dx, dy = X - cx, Y - cy
        los = (np.abs(dx) + np.abs(dy)) <= 2.01
        b = brilho_marca[i]
        if b > 0.05:
            # aceso: o losango vira vidro de âmbar com luz por dentro, e a luz esquenta o marfim em volta
            d = np.abs(dx) + np.abs(dy)
            v = 0.35 + 0.55 * b - 0.18 * d + 0.12 * ((dx + dy) < 0)
            qd.mistura(face & (np.hypot(dx, dy) < 3.6) & ~los, LUZ_QUENTE, 0.35 * b * np.clip(1 - np.hypot(dx, dy) / 3.6, 0, 1))
            qd.pinta("losango", los & (d > 1.5), AMBAR[1], AMBAR[0], borda=False)
            qd.pinta("losango", los & (d <= 1.5), tom(AMBAR, v + 0.15, pontilhado=0), AMBAR[0], borda=False)
        else:
            cor = np.where(((dx + dy) < -0.5)[..., None], np.array([104, 62, 44.0]),
                           np.where(((dx + dy) > 0.5)[..., None], np.array([34, 18, 18.0]), np.array([60, 34, 28.0])))
            qd.pinta("losango", los, cor, MARFIM[0], borda=False)


def ponteiro(qd: Quadro, ang: float, reflexo: float) -> None:
    """O ponteiro de aço azulado (ponta em losango, contrapeso em argola), o eixo de latão e o vidro abaulado."""
    rr = np.hypot(X - PX, Y - PY)
    th = np.degrees(np.arctan2(X - PX, -(Y - PY)))
    face = (rr < R_FACE) & (Y < PY + 0.5)
    # a sombra do ponteiro na face (para baixo e à direita)
    s_a = math.radians(ang)
    ex, ey = PX + 9.8 * math.sin(s_a), PY - 9.8 * math.cos(s_a)
    m, _ = segmento(PX + 1.2, PY + 1.0, ex + 1.2, ey + 1.0, 0.6)
    qd.mistura(m & face, (150, 120, 92), 0.3)
    # o ponteiro: haste de aço azulado, ponta em losango e o contrapeso em argola do outro lado do eixo
    m, t = segmento(PX - 2.2 * math.sin(s_a), PY + 2.2 * math.cos(s_a), ex, ey, 0.62)
    lado = (X - PX) * math.cos(s_a) + (Y - PY) * math.sin(s_a)       # de que lado da haste está o pixel
    qd.pinta("ponteiro", m, np.where((lado < 0)[..., None], AZULADO[3], AZULADO[1]), AZULADO[0])
    tx, ty = PX + 8.4 * math.sin(s_a), PY - 8.4 * math.cos(s_a)
    u = (X - tx) * math.sin(s_a) - (Y - ty) * math.cos(s_a)         # ao longo do ponteiro
    w = (X - tx) * math.cos(s_a) + (Y - ty) * math.sin(s_a)         # de lado
    ponta = (np.abs(u) / 2.4 + np.abs(w) / 1.7) <= 1
    qd.pinta("ponta", ponta, np.where((w < 0)[..., None], AZULADO[3], AZULADO[1]), AZULADO[0])
    qd.pinta("ponta", ponta & (np.abs(u) < 0.6) & (w < 0.2) & (w > -0.9), AZULADO[2], AZULADO[0], borda=False)
    # o eixo: domo de latão com o pino escuro
    m, nn = elipse(PX, PY, 1.6, 1.6)
    qd.pinta("eixo", m, tom(LATAO, ilumina(nn, 0.15, esp=0.8, dureza=6) - 0.15), LATAO[0])
    qd.pinta("eixo", (np.abs(X - PX - 0.5) < 0.5) & (np.abs(Y - PY - 0.5) < 0.5), LATAO[1], LATAO[0], borda=False)
    # o vidro abaulado: um brilho em arco em cima à esquerda e um segundo, curto, que corre devagar
    arco = (np.abs(rr - 12.6) < 0.5) & (th < -18) & (th > -58) & face
    qd.veu(arco, (255, 255, 246), 0.55, fechado=True)
    if reflexo >= 0:
        faixa = face & (np.abs((X - Y * 0.6) - (reflexo * 40 - 18)) < 0.8) & (rr < 12)
        qd.veu(faixa, (255, 252, 236), 0.28, fechado=True)


def chapa(qd: Quadro, luz: float) -> None:
    """A chapa de latão de baixo, com o filete gravado, os parafusos e a luzinha de âmbar."""
    m, n = caixa(8, 29, 39, 42, chanfro=1)
    risco = 0.06 * np.sin(Y * 2.9 + GRAO_A * 2.0)                    # escovado do latão, na horizontal
    v = ilumina(n, 0.2, esp=0.4, dureza=6) * 0.75 - 0.12 + risco - 0.05 * (Y - 30) / 12 - 0.06 * (SAL > 0.96)
    qd.pinta("chapa", m, tom(LATAO, v), LATAO[0])
    fil = caixa(10, 31, 37, 40, chanfro=0)[0] & ~caixa(11, 32, 36, 39, chanfro=0)[0]
    qd.pinta("chapa", fil, tom(LATAO, np.where((X < 11) | (Y < 32), 0.14, 0.66)), LATAO[0])
    # parafusos de fenda nos cantos (a fenda em ângulos diferentes, como na vida)
    for (sx, sy, ang) in ((13.5, 36.0, 35.0), (34.5, 36.0, -20.0)):
        m, nn = elipse(sx, sy, 1.45, 1.45)
        qd.pinta("parafuso", m, tom(LATAO, ilumina(nn, 0.2, esp=0.9, dureza=5) - 0.02), LATAO[0], borda=False)
        qd.pinta("parafuso", (np.hypot(X - sx - 0.9, Y - sy - 0.9) < 1.5) & ~m & (np.hypot(X - sx, Y - sy) < 2.2),
                 LATAO[1], LATAO[0], borda=False)
        a = math.radians(ang)
        m, _ = segmento(sx - 1.1 * math.cos(a), sy - 1.1 * math.sin(a), sx + 1.1 * math.cos(a), sy + 1.1 * math.sin(a),
                        0.45)
        qd.pinta("parafuso", m & (np.hypot(X - sx, Y - sy) < 1.45), LATAO[0], LATAO[0], borda=False)
    # o aro da lâmpada e o vidro lapidado
    lx, ly = PX, 36.5
    m, nn = anel(lx, ly, 2.4, 4.1)
    qd.pinta("aro_luz", m, tom(LATAO, ilumina(nn, 0.14, esp=0.9, dureza=10) - 0.05 + 0.1 * luz), LATAO[0])
    m, nn = elipse(lx, ly, 2.5, 2.5)
    face = ((np.floor(np.arctan2(Y - ly, X - lx) * 3 / math.pi) % 2) == 0) & (np.hypot(X - lx, Y - ly) > 1.2)
    dl0 = np.hypot(X - lx + 0.4, Y - ly + 0.4)
    v = 0.1 + 0.5 * luz + 0.3 * luz * np.clip(1 - dl0 / 2.2, 0, 1) + 0.2 * ilumina(nn, 0.0, esp=0.6, dureza=6) \
        - 0.1 * face
    qd.pinta("vidro_luz", m, tom(AMBAR, v), AMBAR[0])
    qd.pinta("vidro_luz", (np.abs(X - lx + 0.9) < 0.5) & (np.abs(Y - ly + 0.9) < 0.5),
             AMBAR[6] if luz > 0.3 else AMBAR[4], AMBAR[0], borda=False)
    if luz > 0.02:
        # o latão em volta esquenta e o halo de luz em degraus
        dl = np.hypot(X - lx, Y - ly)
        qd.mistura((dl < 9) & (dl > 2.4), LUZ_QUENTE, np.clip(1 - dl / 9, 0, 1) * 0.35 * luz)
        halo(qd, lx, ly, 6.5 + 2.5 * luz, LUZ_QUENTE, 0.42 * luz, degraus=3)


def painel(p: float, luz: float, reflexo: float = -1) -> np.ndarray:
    qd = Quadro()
    placa(qd, luz)
    brilho = [max(0.0, 1 - abs(p - i) / 0.35) for i in range(4)]
    mostrador(qd, ang_de(p), brilho, reflexo)
    chapa(qd, luz)
    ponteiro(qd, ang_de(p), reflexo)
    return qd.fecha()


def suave(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


# A viagem: 0-1 no primeiro andar (a luz ainda acesa, apagando), 2-6 subindo, 7 chega no quarto com o tranco (passa um
# pouco), 8 volta, 9 parado (luz acesa 7 a 9), 10-14 descendo, 15 chega no primeiro (a luz acende de novo).
VIAGEM = [0.0, 0.0, 0.25, 0.9, 1.8, 2.55, 2.92, 3.1, 2.96, 3.0, 2.7, 2.0, 1.15, 0.45, 0.06, -0.06]
LUZ_VIAGEM = [0.85, 0.5, 0.12, 0, 0, 0, 0, 1.0, 0.9, 0.8, 0.3, 0, 0, 0, 0, 1.0]


def elevador(f: int) -> np.ndarray:
    return painel(VIAGEM[f], LUZ_VIAGEM[f], reflexo=f / NQ)


def parado(andar: int):
    def fn(f: int) -> np.ndarray:
        luz = 0.62 + 0.3 * math.sin(2 * math.pi * f / NQ)
        return painel(float(andar), luz, reflexo=f / NQ)
    return fn


ENFEITES = {
    "elevador": (elevador, "centro", "Mostrador de andar de elevador antigo: placa de nogueira em arco, mostrador "
                 "semicircular de marfim com aro de latão e quatro losangos (os andares); o ponteiro de aço azulado sobe "
                 "do primeiro ao quarto, chega com um tranco e a luzinha de âmbar acende; depois desce e acende de novo."),
}
for _n in range(1, 5):
    ENFEITES[f"elevador-{_n}"] = (parado(_n - 1), "centro",
                                  f"O mesmo mostrador de elevador, parado no {['primeiro', 'segundo', 'terceiro', 'quarto'][_n - 1]} "
                                  "andar (o losango dele aceso), com a luzinha de âmbar pulsando devagar.")


def folha_de(nome: str) -> np.ndarray:
    fn = ENFEITES[nome][0]
    return np.concatenate([fn(k) for k in range(NQ)], axis=1)


def previa(pasta: Path, folhas: dict[str, np.ndarray]) -> None:
    pasta.mkdir(parents=True, exist_ok=True)
    fundos = [(246, 238, 219), (14, 22, 26)]
    nomes = list(folhas)
    e2 = 5
    cont = Image.new("RGB", (NQ * Q * e2, len(nomes) * 2 * Q * e2), (0, 0, 0))
    for i, n in enumerate(nomes):
        for j, fundo in enumerate(fundos):
            base = Image.new("RGBA", (NQ * Q, Q), (*fundo, 255))
            base.alpha_composite(Image.fromarray(folhas[n]))
            cont.paste(base.convert("RGB").resize((NQ * Q * e2, Q * e2), Image.NEAREST), (0, (2 * i + j) * Q * e2))
    cont.save(pasta / "enfeites-c-quadros.png")
    quadros = []
    for k in range(NQ):
        tela = Image.new("RGBA", (len(nomes) * (Q + 4) * e2, 2 * (Q + 4) * e2), (0, 0, 0, 255))
        for j, fundo in enumerate(fundos):
            tela.paste(Image.new("RGBA", (tela.width, (Q + 4) * e2), (*fundo, 255)), (0, j * (Q + 4) * e2))
            for i, n in enumerate(nomes):
                q = Image.fromarray(folhas[n][:, k * Q:(k + 1) * Q]).resize((Q * e2, Q * e2), Image.NEAREST)
                tela.alpha_composite(q, (2 * e2 + i * (Q + 4) * e2, 2 * e2 + j * (Q + 4) * e2))
        quadros.append(tela.convert("RGB"))
    quadros[0].save(pasta / "enfeites-c-previa.gif", save_all=True, append_images=quadros[1:], duration=1000 // FPS,
                    loop=0)


def main() -> None:
    SAIDA.mkdir(parents=True, exist_ok=True)
    folhas = {}
    manifesto = {}
    for nome, (fn, ancora, desc) in ENFEITES.items():
        folhas[nome] = folha_de(nome)
        Image.fromarray(folhas[nome]).save(SAIDA / f"{nome}.png", optimize=True)
        manifesto[nome] = {"arquivo": f"/pixel/enfeites/{nome}.png", "quadro": [Q, Q], "quadros": NQ, "fps": FPS,
                           "ancora": ancora, "descricao": desc}
    (SAIDA / "enfeites-c.json").write_text(json.dumps(manifesto, ensure_ascii=False, indent=2) + "\n", "utf-8")
    if "--previa" in sys.argv:
        previa(Path(sys.argv[sys.argv.index("--previa") + 1]), folhas)
    print("ok:", ", ".join(manifesto))


if __name__ == "__main__":
    main()
