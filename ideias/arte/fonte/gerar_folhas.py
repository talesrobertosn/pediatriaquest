#!/usr/bin/env python3
"""Folhas-modelo da Turma do Ped Questões (Pepê, Gigi, Tatá) em SVG.

Fonte da verdade da arte aprovada pelo Tales em 21/12/2026 (Proposta A do projeto completo,
ideias/BRAINSTORM-COMPLETO.md, Parte 4). Gera uma folha por personagem com:
corpo inteiro de frente, 6 expressões, 3 poses, paleta e regras.

Uso: python3 ideias/arte/fonte/gerar_folhas.py   (escreve em ideias/arte/)
"""
from pathlib import Path

SAIDA = Path(__file__).resolve().parent.parent

AMEIXA = "#3B2A3A"
CREME = "#FFF8EE"
PELE = "#FFE1CC"
BOCHECHA = "#FFB3A0"
MARCA = "#2BB3A3"
MARCA_ESC = "#178C80"
PESSEGO = "#FF9F7A"
SOL = "#FFD24D"
LAVANDA = "#B79CFF"
TOMATE = "#E5484D"
CASCO = "#C9BFB5"
CASCO_SOMBRA = "#B5A99C"
FOCINHO = "#E3D9CE"
BRANCO = "#FFFFFF"

ESTILO = f"""<style>
.t{{stroke:{AMEIXA};stroke-width:4;stroke-linecap:round;stroke-linejoin:round}}
.f{{stroke:{AMEIXA};stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round;fill:none}}
.titulo{{font:700 44px 'Baloo 2',Fredoka,sans-serif;fill:{AMEIXA}}}
.sub{{font:600 22px 'Baloo 2',Fredoka,sans-serif;fill:{MARCA_ESC}}}
.rot{{font:600 17px Inter,sans-serif;fill:{AMEIXA}}}
.txt{{font:400 16px Inter,sans-serif;fill:#6F6080}}
.hex{{font:400 13px Inter,sans-serif;fill:#6F6080}}
</style>"""


# ---------------------------------------------------------------- olhos e bocas comuns
def olhos(x1, x2, y, expr, r=10):
    """Olhos para as 6 expressões: neutro, feliz, pensando, surpreso, beicinho, dormindo."""
    if expr == "feliz":
        return (f'<path class="f" stroke-width="4" d="M{x1-r} {y+2} q{r} -{r*1.4} {2*r} 0"/>'
                f'<path class="f" stroke-width="4" d="M{x2-r} {y+2} q{r} -{r*1.4} {2*r} 0"/>')
    if expr == "dormindo":
        return (f'<path class="f" stroke-width="4" d="M{x1-r} {y} q{r} {r} {2*r} 0"/>'
                f'<path class="f" stroke-width="4" d="M{x2-r} {y} q{r} {r} {2*r} 0"/>')
    if expr == "surpreso":
        return "".join(f'<circle cx="{x}" cy="{y}" r="{r*1.25}" fill="{BRANCO}" class="t" stroke-width="3"/>'
                       f'<circle cx="{x}" cy="{y}" r="{r*0.6}" fill="{AMEIXA}"/>' for x in (x1, x2))
    dx, dy = (4, -5) if expr == "pensando" else (0, 0)
    s = "".join(f'<ellipse cx="{x+dx}" cy="{y+dy}" rx="{r*0.85}" ry="{r*1.15}" fill="{AMEIXA}"/>'
                f'<circle cx="{x+dx+3}" cy="{y+dy-5}" r="{r*0.32}" fill="{BRANCO}"/>' for x in (x1, x2))
    if expr == "beicinho":
        s += (f'<path class="f" stroke-width="4" d="M{x1-r-4} {y-r-10} l{2*r+4} 6"/>'
              f'<path class="f" stroke-width="4" d="M{x2+r+4} {y-r-10} l-{2*r+4} 6"/>')
    if expr == "pensando":
        s += f'<path class="f" stroke-width="4" d="M{x2-r} {y-r-14} q{r} -8 {2*r} -2"/>'
    return s


def boca(x, y, expr, larg=16, dente=False):
    if expr == "feliz":
        d = f'<path class="t" stroke-width="3.5" d="M{x-larg} {y-4} q{larg} {larg*1.5} {2*larg} 0 z" fill="#E86A6A"/>'
        if dente:
            d += f'<rect x="{x-4}" y="{y-4}" width="8" height="7" rx="2" fill="{BRANCO}"/>'
        return d
    if expr == "surpreso":
        return f'<ellipse class="t" stroke-width="3.5" cx="{x}" cy="{y+4}" rx="{larg*0.45}" ry="{larg*0.6}" fill="#E86A6A"/>'
    if expr == "pensando":
        return f'<path class="f" stroke-width="3.5" d="M{x-larg*0.4} {y+4} q{larg*0.6} -4 {larg} 2"/>'
    if expr == "beicinho":
        return f'<path class="f" stroke-width="3.5" d="M{x-larg*0.7} {y+8} q{larg*0.7} -{larg*0.8} {larg*1.4} 0"/>'
    if expr == "dormindo":
        return (f'<ellipse class="t" stroke-width="3" cx="{x}" cy="{y+4}" rx="5" ry="4" fill="#E86A6A"/>'
                f'<text x="{x+60}" y="{y-60}" style="font:700 30px \'Baloo 2\',sans-serif;fill:{MARCA_ESC}">z</text>'
                f'<text x="{x+82}" y="{y-86}" style="font:700 22px \'Baloo 2\',sans-serif;fill:{MARCA_ESC}">z</text>')
    s = f'<path class="f" stroke-width="3.5" d="M{x-larg} {y} q{larg} {larg} {2*larg} 0"/>'
    if dente:
        s += f'<rect x="{x-4}" y="{y+5}" width="8" height="6" rx="2" fill="{BRANCO}" class="f" stroke-width="1.5"/>'
    return s


# ---------------------------------------------------------------- Pepê (bebê, humano)
def pepe_cabeca(expr="neutro"):
    """Cabeça centrada em (0,0), raio 70."""
    return (f'<circle class="t" cx="0" cy="0" r="70" fill="{PELE}"/>'
            f'<path class="t" stroke-width="3.5" fill="none" d="M2 -69 q-14 -24 6 -30 q16 -3 10 13 q-5 9 -12 3"/>'
            f'<ellipse class="t" stroke-width="3" cx="-70" cy="4" rx="11" ry="15" fill="{PELE}"/>'
            f'<ellipse class="t" stroke-width="3" cx="70" cy="4" rx="11" ry="15" fill="{PELE}"/>'
            f'<circle cx="-44" cy="24" r="12" fill="{BOCHECHA}" opacity=".9"/>'
            f'<circle cx="44" cy="24" r="12" fill="{BOCHECHA}" opacity=".9"/>'
            + olhos(-26, 26, -2, expr, 10) + boca(0, 30, expr, 15, dente=True))


def pepe_corpo(pose="neutro", expr="neutro"):
    """Corpo inteiro com os pés em y=0, centrado em x=0; altura ~3 cabeças (~300)."""
    braco_e = {"neutro": "M-46 -150 q-34 26 -30 64", "comemorando": "M-46 -158 q-40 -30 -36 -80",
               "acenando": "M-46 -150 q-34 26 -30 64"}[pose]
    braco_d = {"neutro": "M46 -150 q34 26 30 64", "comemorando": "M46 -158 q40 -30 36 -80",
               "acenando": "M46 -158 q46 -24 52 -78"}[pose]
    mao_e = {"neutro": (-76, -86), "comemorando": (-82, -238), "acenando": (-76, -86)}[pose]
    mao_d = {"neutro": (76, -86), "comemorando": (82, -238), "acenando": (98, -236)}[pose]
    s = f'<ellipse cx="0" cy="4" rx="78" ry="10" fill="#EADFD0"/>'
    s += (f'<rect class="t" x="-42" y="-28" width="34" height="28" rx="12" fill="{BRANCO}"/>'
          f'<rect class="t" x="8" y="-24" width="34" height="24" rx="11" fill="{PESSEGO}"/>'
          f'<path class="f" d="M12 -16 h26 M12 -8 h26"/>')
    for d in (braco_e, braco_d):
        s += f'<path class="t" d="{d}" fill="none" stroke="{AMEIXA}" stroke-width="22"/>'
        s += f'<path d="{d}" fill="none" stroke="{MARCA}" stroke-width="15" stroke-linecap="round"/>'
    for (x, y) in (mao_e, mao_d):
        s += f'<circle class="t" cx="{x}" cy="{y}" r="12" fill="{PELE}"/>'
    s += f'<rect class="t" x="-52" y="-176" width="104" height="160" rx="44" fill="{MARCA}"/>'
    s += f'<path class="f" d="M-30 -30 q30 14 60 0" stroke="{MARCA_ESC}"/>'
    s += "".join(f'<circle class="t" stroke-width="2.5" cx="0" cy="{y}" r="6" fill="{SOL}"/>' for y in (-120, -92, -64))
    # estetoscópio de brinquedo
    s += f'<path class="f" stroke="{PESSEGO}" stroke-width="7" d="M-30 -172 q30 44 60 0"/>'
    s += f'<path class="f" d="M-30 -172 q30 44 60 0" stroke-width="2"/>'
    s += f'<circle class="t" stroke-width="3" cx="0" cy="-140" r="11" fill="{SOL}"/>'
    s += f'<g transform="translate(0,-236)">{pepe_cabeca(expr)}</g>'
    return s


# ---------------------------------------------------------------- Gigi (girafa)
def gigi_cabeca(expr="neutro"):
    s = (f'<path class="t" d="M-22 -52 v-26 M22 -52 v-26" fill="none"/>'
         f'<circle class="t" cx="-22" cy="-82" r="8" fill="{PESSEGO}"/><circle class="t" cx="22" cy="-82" r="8" fill="{PESSEGO}"/>'
         f'<ellipse class="t" cx="-60" cy="-24" rx="18" ry="9" fill="{SOL}" transform="rotate(-20 -60 -24)"/>'
         f'<ellipse class="t" cx="60" cy="-24" rx="18" ry="9" fill="{SOL}" transform="rotate(20 60 -24)"/>'
         f'<ellipse class="t" cx="0" cy="0" rx="52" ry="58" fill="{SOL}"/>'
         f'<circle cx="-34" cy="-30" r="7" fill="{PESSEGO}"/><circle cx="38" cy="-36" r="5" fill="{PESSEGO}"/>'
         f'<ellipse class="t" cx="0" cy="34" rx="34" ry="22" fill="#FFE7A6"/>'
         f'<circle cx="-12" cy="30" r="3.5" fill="{AMEIXA}"/><circle cx="12" cy="30" r="3.5" fill="{AMEIXA}"/>')
    s += olhos(-20, 20, -6, expr, 8)
    # óculos redondos por cima dos olhos
    s += (f'<circle class="f" cx="-20" cy="-6" r="17" stroke-width="3.5"/>'
          f'<circle class="f" cx="20" cy="-6" r="17" stroke-width="3.5"/>'
          f'<path class="f" d="M-3 -8 h6" stroke-width="3.5"/>')
    s += boca(0, 44, expr, 11)
    return s


def gigi_corpo(pose="neutro", expr="neutro"):
    s = f'<ellipse cx="0" cy="4" rx="80" ry="10" fill="#EADFD0"/>'
    s += (f'<rect class="t" x="-40" y="-30" width="28" height="30" rx="10" fill="{SOL}"/>'
          f'<rect class="t" x="12" y="-30" width="28" height="30" rx="10" fill="{SOL}"/>'
          f'<rect class="t" x="-40" y="-8" width="28" height="8" rx="3" fill="{AMEIXA}"/>'
          f'<rect class="t" x="12" y="-8" width="28" height="8" rx="3" fill="{AMEIXA}"/>')
    # jaleco
    s += f'<path class="t" d="M-56 -26 q-8 -80 20 -110 h72 q28 30 20 110 z" fill="{LAVANDA}"/>'
    s += f'<path class="f" d="M0 -134 v104"/>'
    s += f'<rect class="t" x="18" y="-80" width="22" height="18" rx="4" fill="{BRANCO}" stroke-width="2.5"/>'
    # pescoço com marcas de régua
    s += f'<rect class="t" x="-20" y="-300" width="40" height="180" rx="16" fill="{SOL}"/>'
    for i, y in enumerate(range(-280, -140, 20)):
        larg = 14 if i % 2 == 0 else 9
        s += f'<path class="f" d="M-20 {y} h{larg}" stroke-width="3"/>'
    s += f'<circle cx="8" cy="-250" r="7" fill="{PESSEGO}"/><circle cx="4" cy="-190" r="8" fill="{PESSEGO}"/>'
    # braços e acessórios
    if pose == "neutro":
        s += f'<path class="t" d="M-50 -120 q-24 30 -18 60" fill="none" stroke-width="16"/>'
        s += f'<path d="M-50 -120 q-24 30 -18 60" fill="none" stroke="{LAVANDA}" stroke-width="9" stroke-linecap="round"/>'
        s += f'<rect class="t" x="42" y="-112" width="50" height="64" rx="6" fill="{BRANCO}"/>'
        s += f'<rect class="t" x="58" y="-118" width="18" height="10" rx="3" fill="{MARCA}" stroke-width="2.5"/>'
        s += f'<path class="f" d="M51 -94 h32 M51 -80 h32 M51 -66 h22"/>'
    elif pose == "apontando":
        s += f'<path class="t" d="M50 -122 q40 -20 74 -40" fill="none" stroke-width="16"/>'
        s += f'<path d="M50 -122 q40 -20 74 -40" fill="none" stroke="{LAVANDA}" stroke-width="9" stroke-linecap="round"/>'
        s += f'<circle class="t" cx="128" cy="-42" r="10" fill="{SOL}"/>'
        s += f'<path class="t" d="M134 -48 l16 -8" stroke-width="6"/>'
        s += f'<path class="t" d="M-50 -120 q-24 30 -18 60" fill="none" stroke-width="16"/>'
        s += f'<path d="M-50 -120 q-24 30 -18 60" fill="none" stroke="{LAVANDA}" stroke-width="9" stroke-linecap="round"/>'
    elif pose == "medindo":
        s += f'<rect class="t" x="70" y="-300" width="22" height="300" rx="5" fill="{BRANCO}"/>'
        for y in range(-290, -10, 20):
            s += f'<path class="f" d="M70 {y} h10" stroke-width="2"/>'
        s += f'<path class="t" d="M48 -124 q14 -4 22 -2" fill="none" stroke-width="16"/>'
        s += f'<path d="M48 -124 q14 -4 22 -2" fill="none" stroke="{LAVANDA}" stroke-width="9" stroke-linecap="round"/>'
        s += f'<path class="t" d="M-50 -120 q-24 30 -18 60" fill="none" stroke-width="16"/>'
        s += f'<path d="M-50 -120 q-24 30 -18 60" fill="none" stroke="{LAVANDA}" stroke-width="9" stroke-linecap="round"/>'
    s += f'<g transform="translate(0,-340)">{gigi_cabeca(expr)}</g>'
    return s


# ---------------------------------------------------------------- Tatá (tatu-bola socorrista)
def tata_cabeca(expr="neutro"):
    """Cabeça de perfil olhando para a esquerda, centro do crânio em (0,0)."""
    s = (f'<ellipse class="t" cx="34" cy="-30" rx="12" ry="18" fill="{FOCINHO}" transform="rotate(20 34 -30)"/>'
         f'<path class="t" d="M40 10 q-10 -50 -50 -46 q-40 4 -62 34 q-10 16 6 22 q30 10 66 6 q36 -2 40 -16 z" fill="{FOCINHO}"/>'
         f'<circle cx="-70" cy="12" r="7" fill="{AMEIXA}"/>')
    if expr in ("feliz", "dormindo"):
        s += olhos(-10, 9999, -8, expr, 8).split('<path class="f" stroke-width="4" d="M9991')[0]
    elif expr == "surpreso":
        s += f'<circle cx="-10" cy="-8" r="11" fill="{BRANCO}" class="t" stroke-width="3"/><circle cx="-10" cy="-8" r="6" fill="{AMEIXA}"/>'
    else:
        dx, dy = (4, -4) if expr == "pensando" else (0, 0)
        s += f'<ellipse cx="{-10+dx}" cy="{-8+dy}" rx="7" ry="9" fill="{AMEIXA}"/><circle cx="{-7+dx}" cy="{-12+dy}" r="2.6" fill="{BRANCO}"/>'
        if expr == "beicinho":
            s += f'<path class="f" stroke-width="4" d="M-24 -24 l18 6"/>'
    s += boca(-38, 14, expr, 9)
    # capacete
    s += (f'<path class="t" d="M-34 -30 q34 -52 74 -8 z" fill="{TOMATE}"/>'
          f'<rect class="t" x="-40" y="-34" width="86" height="11" rx="5" fill="{TOMATE}"/>'
          f'<rect class="t" x="-2" y="-58" width="16" height="14" rx="3" fill="{BRANCO}" stroke-width="2.5"/>')
    return s


def tata_corpo(pose="neutro", expr="neutro"):
    s = f'<ellipse cx="0" cy="4" rx="96" ry="11" fill="#EADFD0"/>'
    if pose == "bola":
        s += f'<circle class="t" cx="0" cy="-74" r="74" fill="{CASCO}"/>'
        for r in (58, 40, 22):
            s += f'<path class="f" d="M{-r} -74 a{r} {r} 0 0 1 {2*r} 0" stroke="{PESSEGO}" stroke-width="7"/>'
            s += f'<path class="f" d="M{-r} -74 a{r} {r} 0 0 1 {2*r} 0" stroke-width="2"/>'
        s += f'<path class="t" d="M-30 -146 q30 -40 62 0 z" fill="{TOMATE}"/>'
        s += f'<rect class="t" x="-38" y="-150" width="78" height="10" rx="5" fill="{TOMATE}"/>'
        s += f'<ellipse class="t" cx="-4" cy="-20" rx="16" ry="10" fill="{FOCINHO}"/>'
        s += f'<circle cx="-14" cy="-22" r="4" fill="{AMEIXA}"/>'
        return s
    # corpo em pé, de perfil (cabeça para a esquerda)
    s += (f'<rect class="t" x="-60" y="-34" width="28" height="34" rx="10" fill="{CASCO_SOMBRA}"/>'
          f'<rect class="t" x="30" y="-34" width="28" height="34" rx="10" fill="{CASCO_SOMBRA}"/>'
          f'<path class="t" d="M80 -46 q40 4 52 -18" fill="none" stroke-width="12"/>'
          f'<path d="M80 -46 q40 4 52 -18" fill="none" stroke="{CASCO}" stroke-width="6" stroke-linecap="round"/>')
    s += f'<path class="t" d="M-86 -30 q-4 -128 86 -134 q90 6 86 134 z" fill="{CASCO}"/>'
    for i, x in enumerate((-48, -16, 16, 48)):
        s += f'<path class="f" d="M{x} -156 q{8 if x>0 else -8} 64 0 126" stroke="{PESSEGO}" stroke-width="8"/>'
        s += f'<path class="f" d="M{x} -156 q{8 if x>0 else -8} 64 0 126" stroke-width="2"/>'
    s += f'<path class="f" d="M-86 -30 h172" stroke-width="3"/>'
    # mochila de socorro
    s += (f'<rect class="t" x="30" y="-132" width="54" height="58" rx="10" fill="{BRANCO}"/>'
          f'<path d="M57 -116 v26 M44 -103 h26" stroke="{TOMATE}" stroke-width="7" stroke-linecap="round"/>')
    if pose == "correndo":
        s += f'<path class="f" d="M110 -120 h40 M118 -96 h46 M110 -72 h36" stroke="{MARCA}" stroke-width="5"/>'
    s += f'<g transform="translate(-92,-120)">{tata_cabeca(expr)}</g>'
    return s


# ---------------------------------------------------------------- montagem da folha
EXPRESSOES = [("neutro", "Neutro"), ("feliz", "Feliz (acerto)"), ("pensando", "Pensando"),
              ("surpreso", "Surpreso"), ("beicinho", "Beicinho (erro)"), ("dormindo", "Dormindo (parado)")]

PERSONAGENS = {
    "pepe": {
        "nome": "Pepê, o bebê", "papel": "O paciente-aluno. Cresce com o progresso de quem estuda (RN → formatura).",
        "corpo": pepe_corpo, "cabeca": pepe_cabeca, "escala_cabeca": 1.0,
        "poses": [("neutro", "neutro", "Neutro"), ("comemorando", "feliz", "Comemorando"), ("acenando", "feliz", "Acenando")],
        "paleta": [("Pele", PELE), ("Bochecha", BOCHECHA), ("Macacão", MARCA), ("Botões", SOL), ("Estetoscópio", PESSEGO), ("Contorno", AMEIXA)],
        "regras": ["Altura: 3 cabeças. Cabeça redonda, um tufo de cabelo em espiral, um dente.",
                   "Meia direita listrada pêssego sempre caindo; a esquerda branca.",
                   "Não fala frases: balbucia. Nunca chora de verdade, só beicinho que passa.",
                   "Território: inicial, sessão (engatinha na barra de progresso), conta, vídeos."],
    },
    "gigi": {
        "nome": "Gigi, a girafa", "papel": "Professora e enfermeira-chefe. Mede, calcula, organiza.",
        "corpo": gigi_corpo, "cabeca": gigi_cabeca, "escala_cabeca": 1.15,
        "poses": [("neutro", "neutro", "Com a prancheta"), ("apontando", "feliz", "Apontando"), ("medindo", "pensando", "Medindo")],
        "paleta": [("Pelagem", SOL), ("Manchas", PESSEGO), ("Focinho", "#FFE7A6"), ("Jaleco", LAVANDA), ("Prancheta", BRANCO), ("Contorno", AMEIXA)],
        "regras": ["O pescoço tem marcas de régua a cada 10 cm: é uma curva de crescimento ambulante.",
                   "Óculos redondos sempre; jaleco curto lilás.",
                   "Voz dos avisos de segurança das calculadoras.",
                   "Território: calculadoras, curvas, cronograma, resumos, revisão, suporte, admin."],
    },
    "tata": {
        "nome": "Tatá, o tatu-bola", "papel": "Socorrista da turma. Corre, protege, compete.",
        "corpo": tata_corpo, "cabeca": tata_cabeca, "escala_cabeca": 1.15,
        "poses": [("neutro", "neutro", "Em pé"), ("correndo", "feliz", "Correndo (urgência)"), ("bola", "neutro", "Bola-escudo (vacinas)")],
        "paleta": [("Casco", CASCO), ("Faixas", PESSEGO), ("Focinho", FOCINHO), ("Capacete", TOMATE), ("Mochila", BRANCO), ("Contorno", AMEIXA)],
        "regras": ["Tatu-bola brasileiro: casco com faixas pêssego, focinho comprido, patas curtas.",
                   "Capacete vermelho de bombeiro com plaquinha branca; mochila com cruz.",
                   "Vira bola-escudo para proteger (vacinas) e rola nas transições e no carregamento.",
                   "Território: emergência, simulados, ranking, conquistas, vacinas, carregando."],
    },
}


def folha(chave):
    p = PERSONAGENS[chave]
    W, H = 1600, 1100
    s = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">', ESTILO,
         f'<rect width="{W}" height="{H}" fill="{CREME}"/>',
         f'<text class="titulo" x="60" y="86">{p["nome"]}</text>',
         f'<text class="txt" x="60" y="122">{p["papel"]} · Folha-modelo v1 · Ped Questões · aprovada a Turma em 21/12/2026</text>',
         f'<rect x="40" y="150" width="440" height="900" rx="26" fill="{BRANCO}" stroke="#EADFD0" stroke-width="2"/>',
         f'<text class="sub" x="70" y="192">Frente, neutro</text>',
         f'<g transform="translate(260,{960 if chave != "gigi" else 1000}) scale({1.3 if chave == "pepe" else 1.05 if chave == "gigi" else 1.35})">{p["corpo"]("neutro", "neutro")}</g>']
    # expressões
    s.append(f'<text class="sub" x="520" y="192">Expressões</text>')
    for i, (e, rot) in enumerate(EXPRESSOES):
        cx = 600 + (i % 6) * 166
        cy = 300
        sc = 0.9 * p["escala_cabeca"]
        s.append(f'<circle cx="{cx}" cy="{cy}" r="78" fill="{BRANCO}" stroke="#EADFD0" stroke-width="2"/>')
        s.append(f'<g transform="translate({cx + (30 if chave == "tata" else 0)},{cy + (16 if chave == "gigi" else 6)}) scale({sc})">{p["cabeca"](e)}</g>')
        s.append(f'<text class="rot" x="{cx}" y="{cy + 108}" text-anchor="middle">{rot}</text>')
    # poses
    s.append(f'<text class="sub" x="520" y="460">Poses</text>')
    for i, (pose, e, rot) in enumerate(p["poses"]):
        x0 = 520 + i * 340
        s.append(f'<rect x="{x0}" y="480" width="320" height="380" rx="22" fill="{BRANCO}" stroke="#EADFD0" stroke-width="2"/>')
        esc = 0.9 if chave == "pepe" else 0.72 if chave == "gigi" else 0.95
        s.append(f'<g transform="translate({x0 + 160},{820}) scale({esc})">{p["corpo"](pose, e)}</g>')
        s.append(f'<text class="rot" x="{x0 + 160}" y="848" text-anchor="middle">{rot}</text>')
    # paleta e regras
    s.append(f'<text class="sub" x="520" y="910">Paleta</text>')
    for i, (nome, cor) in enumerate(p["paleta"]):
        x = 520 + i * 92
        s.append(f'<rect x="{x}" y="928" width="72" height="56" rx="14" fill="{cor}" stroke="{AMEIXA}" stroke-width="2"/>')
        s.append(f'<text class="rot" x="{x}" y="1008" style="font-size:14px">{nome}</text>')
        s.append(f'<text class="hex" x="{x}" y="1026">{cor}</text>')
    s.append(f'<text class="sub" x="1100" y="910">Regras</text>')
    for i, r in enumerate(p["regras"]):
        s.append(f'<foreignObject x="1100" y="{922 + i * 40}" width="460" height="40"><div xmlns="http://www.w3.org/1999/xhtml" style="font:400 14px Inter,sans-serif;color:#3B2A3A;line-height:1.3">· {r}</div></foreignObject>')
    s.append('</svg>')
    return "\n".join(s)


def turma():
    W, H = 1200, 520
    s = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">', ESTILO,
         f'<rect width="{W}" height="{H}" rx="30" fill="{CREME}"/>',
         f'<text class="titulo" x="60" y="78">A Turma do Ped Questões</text>',
         f'<g transform="translate(250,470) scale(1.05)">{pepe_corpo("acenando", "feliz")}</g>',
         f'<g transform="translate(600,480) scale(0.95)">{gigi_corpo("neutro", "feliz")}</g>',
         f'<g transform="translate(960,470) scale(1.15)">{tata_corpo("neutro", "feliz")}</g>',
         '</svg>']
    return "\n".join(s)


if __name__ == "__main__":
    for chave in PERSONAGENS:
        (SAIDA / f"folha-{chave}.svg").write_text(folha(chave), encoding="utf-8")
    (SAIDA / "turma.svg").write_text(turma(), encoding="utf-8")
    print("ok:", ", ".join(f"folha-{c}.svg" for c in PERSONAGENS), "e turma.svg")
