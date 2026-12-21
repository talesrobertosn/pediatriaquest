#!/usr/bin/env python3
"""
Gera as páginas públicas das classificações em public/classificacoes-ortopedia/ (Tales, 08/12/2026).

Decisões do Tales: umas 40 classificações, em HTML puro, só para o Google (sem link dentro do aplicativo).
A figura do livro não vai para a página pública (regra de 09/11/2026); o texto sai de
conteudo/classificacoes/<id>.json e o convite leva a #/classificacoes/<id>.
Regras das páginas públicas: sem total do acervo, sem preço, sem nome de outra marca, sem JavaScript.

Rode antes de gerar_sitemap.py.
"""

from __future__ import annotations

import html
import json
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from comum import DIR_PUBLICO  # noqa: E402
from gerar_paginas_seo import SITE, esc, ld, migalhas_ld, resumir, rodape, topo  # noqa: E402
from gerar_resumos_seo import inline, puro  # noqa: E402

RAIZ_PROJETO = Path(__file__).resolve().parent.parent
FONTE = RAIZ_PROJETO / "conteudo" / "classificacoes"
PASTA = "classificacoes-ortopedia"
DIR_SAIDA = DIR_PUBLICO / PASTA

# As 10 abertas no site e as 30 que mais aparecem nas questões. Lista fixa para os endereços não mudarem.
ESCOLHIDAS = [
    "garden", "salter-harris", "herring", "bado", "neer", "weber", "hawkins", "sanders", "gustilo-anderson", "lichtman",
    "palmer", "wassel", "bayne-klug", "mayfield", "gartland", "bryan-morrey", "leddy-packer", "ao-spine-toracolombar",
    "fernandez", "anderson-dalonzo", "garcia-elias", "doyle", "delbet", "wiltse", "blauth", "odriscoll-coronoide",
    "mason", "langenskiold", "letournel", "ogden-tuberosidade", "vancouver", "young-burgess", "schatzker",
    "snyder-slap", "cierny-mader", "robinson-clavicula", "lenke", "rockwood-acromioclavicular", "pipkin",
    "tscherne", "pauwels", "ao-ota", "lauge-hansen",
]

# Página-guia das 20 mais cobradas (Tales, 10/12/2026): feita para quem procura curso de ortopedia e residência.
GUIA = "mais-cobradas"
MAIS_COBRADAS = [
    "salter-harris", "garden", "pauwels", "gustilo-anderson", "tscherne", "ao-ota", "neer", "weber", "lauge-hansen",
    "schatzker", "gartland", "hawkins", "sanders", "bado", "mason", "young-burgess", "letournel", "herring",
    "lichtman", "ao-spine-toracolombar",
]

REGIOES = {
    "ombro": "Ombro e úmero", "cotovelo": "Cotovelo e antebraço", "mao": "Mão e punho", "coluna": "Coluna",
    "pelve": "Pelve e acetábulo", "quadril": "Quadril e fêmur proximal", "joelho": "Joelho e tíbia",
    "pe": "Pé e tornozelo", "crianca": "Criança", "geral": "Princípios", "patologias": "Patologias",
}

ESTILO_PAGINA = """<style>
.tabela { overflow-x: auto; margin: 0.5rem 0 1.25rem; }
.tabela table { min-width: 28rem; }
.tabela th, .tabela td { text-align: left; vertical-align: top; }
.fontes li { margin: 0 0 0.4rem; }
</style>"""

ESTILO_GUIA = """<style>
.sumario { columns: 2 14rem; padding-left: 1.1rem; }
.sumario li { margin: 0 0 0.3rem; }
.clf { background: var(--superficie); border: 1px solid var(--traco); border-radius: 16px; padding: 1.1rem 1.2rem; margin: 1.25rem 0; }
.clf h2 { margin-top: 0; }
.clf .regiao { color: var(--texto-2); font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.06em; margin: 0; }
.tipos { display: grid; grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr)); gap: 0.6rem; margin: 0.9rem 0; padding: 0; list-style: none; }
.tipos li { background: var(--superficie-2); border: 1px solid var(--traco); border-radius: 12px; padding: 0.65rem 0.75rem 0.7rem; }
.tipos .rot { display: block; font-weight: 800; font-size: 1.05rem; color: var(--destaque); }
.tipos .curto { display: block; font-size: 0.9rem; line-height: 1.35; }
.tipos .barra { display: block; height: 4px; border-radius: 4px; margin-top: 0.5rem; background: var(--traco); }
.tipos .barra span { display: block; height: 100%; border-radius: 4px; }
.g1 span { width: 25%; background: #1f7a4d; } .g2 span { width: 50%; background: #a87a1f; }
.g3 span { width: 75%; background: #c0612b; } .g4 span { width: 100%; background: #a3322b; }
.prova { background: var(--ouro-veu); border-radius: 12px; padding: 0.7rem 0.9rem; margin: 0.6rem 0; }
.prova p { margin: 0.2rem 0; }
.links a { margin-right: 1rem; }
</style>"""


def tabela(cabecalho: list[str], linhas: list[list[str]]) -> str:
    cab = "".join(f'<th scope="col">{esc(c)}</th>' for c in cabecalho)
    corpo = "".join("<tr>" + "".join(f"<td>{c}</td>" for c in linha) + "</tr>" for linha in linhas)
    return f'<div class="tabela"><table><thead><tr>{cab}</tr></thead><tbody>{corpo}</tbody></table></div>'


def pagina(c: dict, vizinhas: list[dict]) -> str:
    raiz = "../../"
    caminho = f"{PASTA}/{c['id']}/"
    nome = c["nome"]
    titulo = f"Classificação de {nome}: {c['oQue']} | Orto Questões"
    descricao = resumir(f"Classificação de {nome} ({c['oQue'].lower()}): o que define cada tipo e como os tratados a apresentam. "
                        f"{puro(c['chamada'])}", 160)
    extra = ESTILO_PAGINA + ld(migalhas_ld(("Orto Questões", ""), ("Classificações", f"{PASTA}/"), (nome, caminho)))
    partes = [topo(titulo, descricao, caminho, extra, raiz),
              f'<p class="meta"><a href="../">Classificações em ortopedia</a> · {esc(REGIOES[c["regiao"]])}</p>',
              f"<h1>Classificação de {esc(nome)}</h1>",
              f"<p><strong>{esc(c['oQue'])}.</strong> {inline(c['chamada'])}</p>",
              "<h2>Tipos</h2>"]
    linhas = []
    for t in c["tipos"]:
        observacao = inline(t.get("nota", ""))
        linhas.append([f"<strong>{esc(t['rotulo'])}</strong>",
                       f"<strong>{inline(t['curto'])}.</strong> {inline(t['ve'])}", observacao])
    partes.append(tabela(["Tipo", "O que define", "O que muda"], linhas))
    if c.get("grupos"):
        partes.append("<h2>Como os tipos se juntam na prática</h2><ul>" + "".join(
            f"<li><strong>{esc(g['nome'])}</strong> ({esc(', '.join(g['tipos']))}): {inline(g.get('texto', ''))}</li>"
            for g in c["grupos"]) + "</ul>")
    if c.get("comparacao"):
        livros = c["livros"]
        partes.append("<h2>O que muda de um tratado para outro</h2>")
        partes.append(tabela([""] + [l["nome"] for l in livros],
                             [[f"<strong>{esc(x['rotulo'])}</strong>"] + [inline(x["valores"].get(l["chave"], "")) for l in livros]
                              for x in c["comparacao"]]))
    if c.get("pegadinhas"):
        p = c["pegadinhas"][0]
        partes.append(f"<h2>Uma pergunta que derruba</h2><p><strong>{inline(p['frente'])}</strong></p><p>{inline(p['verso'])}</p>")
    partes.append(
        "<h2>Ver as figuras dos livros e se testar</h2>"
        f"<p>No Orto Questões, a ficha de {esc(nome)} mostra o desenho de cada tipo tirado dos tratados, o teste "
        "de reconhecer o tipo e as questões do banco que citam a classificação.</p>"
        f'<p><a class="acao" href="{raiz}#/classificacoes/{esc(c["id"])}">Abrir a ficha de {esc(nome)}</a></p>')
    partes.append('<h2>Fontes</h2><ul class="fontes">' + "".join(f"<li>{inline(l['fonte'])}</li>" for l in c["livros"]) + "</ul>")
    if vizinhas:
        partes.append("<h2>Outras classificações da mesma região</h2><ul>" + "".join(
            f'<li><a href="../{v["id"]}/">{esc(v["nome"])}</a>: {esc(v["oQue"].lower())}</li>' for v in vizinhas) + "</ul>")
    partes.append(rodape(raiz))
    return "\n".join(partes)


def guia(fichas: dict[str, dict]) -> str:
    raiz = "../../"
    caminho = f"{PASTA}/{GUIA}/"
    escolhidas = [fichas[i] for i in MAIS_COBRADAS if i in fichas]
    titulo = "As 20 classificações mais cobradas em ortopedia: guia para residência, R1 e R2 | Orto Questões"
    descricao = ("As 20 classificações de ortopedia que mais caem na residência, no TARO e no TEOT, explicadas tipo a "
                 "tipo: GARDEN, SALTER-HARRIS, GUSTILO, WEBER, SCHATZKER e mais. Guia de estudo para R1, R2 e R3.")
    itens = {"@context": "https://schema.org", "@type": "ItemList",
             "name": "Classificações mais cobradas em ortopedia",
             "itemListElement": [{"@type": "ListItem", "position": n + 1, "name": f"Classificação de {c['nome']}",
                                  "url": f"{SITE}{PASTA}/{c['id']}/"} for n, c in enumerate(escolhidas)]}
    extra = (ESTILO_PAGINA + ESTILO_GUIA + ld(itens)
             + ld(migalhas_ld(("Orto Questões", ""), ("Classificações", f"{PASTA}/"), ("Mais cobradas", caminho))))
    partes = [topo(titulo, descricao, caminho, extra, raiz),
              f'<p class="meta"><a href="../">Classificações em ortopedia</a> · Guia de estudo</p>',
              "<h1>As 20 classificações mais cobradas em ortopedia</h1>",
              "<p>Classificação é o assunto que mais derruba na residência de ortopedia. Ela aparece no R1, quando "
              "você precisa descrever a radiografia na passagem de plantão; no R2 e no R3, quando a conduta depende "
              "do tipo; e em toda prova, do TARO ao TEOT. Este guia reúne as <strong>20 classificações que mais "
              "aparecem nas questões</strong>, cada uma com o que define os tipos e a pegadinha que a banca gosta "
              "de usar.</p>",
              "<p>Se você procura um <strong>curso de ortopedia para a residência</strong>, comece por aqui: entender "
              "a lógica de cada classificação vale mais do que decorar a tabela, e é isso que separa quem acerta de "
              "quem chuta.</p>",
              '<h2>As 20, em ordem</h2><ol class="sumario">' + "".join(
                  f'<li><a href="#{c["id"]}">{esc(c["nome"])}</a>: {esc(c["oQue"].lower())}</li>' for c in escolhidas)
              + "</ol>"]
    for n, c in enumerate(escolhidas, 1):
        tipos = "".join(
            f'<li><span class="rot">{esc(t["rotulo"])}</span><span class="curto">{inline(t["curto"])}</span>'
            + (f'<span class="barra g{min(max(int(t["gravidade"]), 1), 4)}"><span></span></span>' if t.get("gravidade") else "")
            + "</li>" for t in c["tipos"])
        prova = ""
        if c.get("pegadinhas"):
            p = c["pegadinhas"][0]
            prova = (f'<div class="prova"><p><strong>Na prova:</strong> {inline(p["frente"])}</p>'
                     f"<p>{inline(p['verso'])}</p></div>")
        partes.append(
            f'<section class="clf" id="{esc(c["id"])}"><p class="regiao">{n}. {esc(REGIOES[c["regiao"]])}</p>'
            f"<h2>Classificação de {esc(c['nome'])}</h2>"
            f"<p><strong>{esc(c['oQue'])}.</strong> {inline(c['chamada'])}</p>"
            f'<ul class="tipos">{tipos}</ul>{prova}'
            f'<p class="links"><a href="../{esc(c["id"])}/">Cada tipo explicado</a>'
            f'<a href="{raiz}#/classificacoes/{esc(c["id"])}">Ver as figuras dos livros</a></p></section>')
    partes.append(
        "<h2>Como estudar classificação na residência</h2>"
        "<p><strong>No R1</strong>, aprenda a descrever: qual osso, qual traço, quanto desviou. As classificações "
        "de GARDEN, WEBER, NEER, SALTER-HARRIS e GUSTILO resolvem a maior parte do pronto-socorro.</p>"
        "<p><strong>No R2</strong>, ligue o tipo à conduta: SCHATZKER decide a placa, HAWKINS diz o risco de "
        "necrose, LAUGE-HANSEN explica o mecanismo e a redução.</p>"
        "<p><strong>No R3 e para o TEOT</strong>, compare os tratados: a mesma classificação muda de um livro "
        "para outro, e é aí que a banca monta a pegadinha.</p>"
        "<p>O jeito mais rápido de fixar é <strong>ver o desenho e responder questões</strong> logo em seguida. "
        "No Orto Questões, cada classificação tem a figura de cada tipo tirada dos tratados, um teste de "
        "reconhecer o tipo e as questões de prova que a citam, comentadas.</p>"
        f'<p><a class="acao" href="{raiz}#/classificacoes">Abrir as classificações no Orto Questões</a></p>'
        "<h2>Perguntas frequentes</h2>"
        "<h3>Qual a classificação mais cobrada em ortopedia?</h3>"
        "<p>SALTER-HARRIS, das fraturas da fise na criança, é a que mais aparece nas questões, seguida das "
        "classificações de trauma do adulto como GARDEN, GUSTILO e WEBER.</p>"
        "<h3>Preciso decorar todas as classificações no R1?</h3>"
        "<p>Não. No primeiro ano, foque nas que mudam a conduta no plantão. As demais entram aos poucos, junto "
        "com o assunto de cada rodízio.</p>"
        "<h3>As classificações caem no TARO e no TEOT?</h3>"
        "<p>Sim, nas duas provas, e muitas vezes como imagem: a banca mostra a radiografia ou o desenho e pede "
        "o tipo.</p>")
    partes.append(rodape(raiz))
    return "\n".join(partes)


def indice(fichas: list[dict]) -> str:
    caminho = f"{PASTA}/"
    titulo = "Classificações em ortopedia: tipos explicados e comparados | Orto Questões"
    descricao = ("Classificações de fraturas e doenças ortopédicas cobradas na residência de ortopedia, no TARO e no TEOT: o que define cada tipo "
                 "e como os tratados as apresentam.")
    partes = [topo(titulo, descricao, caminho, ld(migalhas_ld(("Orto Questões", ""), ("Classificações", caminho))), "../"),
              "<h1>Classificações em ortopedia</h1>", f"<p>{esc(descricao)}</p>",
              f'<p><a class="acao" href="{GUIA}/">As 20 mais cobradas na residência, num guia só</a></p>']
    for chave, regiao in REGIOES.items():
        da_regiao = [c for c in fichas if c["regiao"] == chave]
        if not da_regiao:
            continue
        partes.append(f"<h2>{esc(regiao)}</h2><ul>" + "".join(
            f'<li><a href="{c["id"]}/">{esc(c["nome"])}</a>: {esc(c["oQue"].lower())}</li>' for c in da_regiao) + "</ul>")
    partes.append(rodape("../"))
    return "\n".join(partes)


def principal() -> int:
    faltam = [i for i in ESCOLHIDAS if not (FONTE / f"{i}.json").exists()]
    if faltam:
        print(f"Classificações sem ficha, fora das páginas públicas: {', '.join(faltam)}")
    fichas = [json.loads((FONTE / f"{i}.json").read_text(encoding="utf-8")) for i in ESCOLHIDAS if i not in faltam]
    shutil.rmtree(DIR_SAIDA, ignore_errors=True)
    for c in fichas:
        vizinhas = [v for v in fichas if v["regiao"] == c["regiao"] and v["id"] != c["id"]]
        destino = DIR_SAIDA / c["id"]
        destino.mkdir(parents=True, exist_ok=True)
        (destino / "index.html").write_text(pagina(c, vizinhas), encoding="utf-8")
    (DIR_SAIDA / "index.html").write_text(indice(fichas), encoding="utf-8")
    (DIR_SAIDA / GUIA).mkdir(parents=True, exist_ok=True)
    (DIR_SAIDA / GUIA / "index.html").write_text(guia({c["id"]: c for c in fichas}), encoding="utf-8")
    print(f"Classificações públicas: {len(fichas)} páginas em public/{PASTA}/ ({SITE}{PASTA}/)")
    return 0


if __name__ == "__main__":
    raise SystemExit(principal())
