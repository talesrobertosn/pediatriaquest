#!/usr/bin/env python3
"""
Gera public/sitemap.xml e public/robots.txt.

O aplicativo roda por hash (#/treinar, #/sobre) e o Google descarta o
fragmento: para ele tudo isso é a raiz. O conteúdo que o buscador consegue
ler e indexar está nas páginas estáticas de public/questoes/, geradas por
gerar_paginas_seo.py — uma por assunto e uma por questão —, nos guias, nas
páginas de destino e nos resumos da Biblioteca (gerar_resumos_seo.py). Rode
aqueles scripts antes deste; no deploy eles rodam em sequência.
"""

from __future__ import annotations

import datetime as dt
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from comum import CAMINHO_INDICE, DIR_PUBLICO  # noqa: E402
from gerar_paginas_destino import PAGINAS, PAGINAS_EXTRAS  # noqa: E402

PAGINAS_DESTINO = PAGINAS + PAGINAS_EXTRAS

SITE = "https://ortoquestoes.com.br/"
DIR_QUESTOES = DIR_PUBLICO / "questoes"
DIR_GUIAS = DIR_PUBLICO / "guias"
DIR_RESUMOS = DIR_PUBLICO / "resumos"
INDICE_BIBLIOTECA = DIR_PUBLICO / "biblioteca" / "indice.json"
ARQUIVO_GUIAS = DIR_GUIAS / "_seo.json"

ROBOTS = f"""User-agent: *
Allow: /

Sitemap: {SITE}sitemap.xml
Sitemap: {SITE}sitemap-imagens.xml
Sitemap: {SITE}sitemap-imagens-questoes.xml
Sitemap: {SITE}sitemap-imagens-atlas.xml
"""


# Páginas públicas do Atlas 3D (paginas_atlas_seo.py) com galerias de capturas reais do atlas.
# e a do simulador de ultrassom (paginas_ultrassom_seo.py, 04/12/2026), com as capturas de public/ultrassom/hub/.
PAGINAS_ATLAS_IMAGENS = ["atlas-3d-online", "atlas-3d", "esqueleto-humano-3d", "musculos-do-corpo-humano-3d", "simulador-de-ultrassom"]


def mapa_de_imagens_do_atlas() -> int:
    """sitemap-imagens-atlas.xml (11/11/2026): as capturas do Atlas 3D (public/atlas3d/telas/) de cada página
    pública do atlas, com título e legenda tirados do alt e do figcaption, para o Google Imagens."""
    from html import unescape
    from xml.sax.saxutils import escape

    linhas = []
    total = 0
    for pasta in PAGINAS_ATLAS_IMAGENS:
        pagina = DIR_PUBLICO / pasta / "index.html"
        if not pagina.exists():
            continue
        texto = pagina.read_text(encoding="utf-8")
        figuras = re.findall(r'<img src="\.\./((?:atlas3d/telas|ultrassom/hub)/[^"]+)"[^>]*?alt="([^"]*)"[^>]*></a><figcaption>([^<]*)</figcaption>', texto)
        if not figuras:
            continue
        blocos = "".join(
            f"<image:image><image:loc>{escape(SITE + unescape(arquivo))}</image:loc>"
            f"<image:title>{escape(unescape(alt))}</image:title><image:caption>{escape(unescape(legenda))}</image:caption></image:image>"
            for arquivo, alt, legenda in figuras
        )
        total += len(figuras)
        linhas.append(f"<url><loc>{SITE}{pasta}/</loc>{blocos}</url>")
    xml = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
           *linhas, "</urlset>"]
    (DIR_PUBLICO / "sitemap-imagens-atlas.xml").write_text("\n".join(xml) + "\n", encoding="utf-8")
    return total


def mapa_de_imagens_das_questoes() -> int:
    """sitemap-imagens-questoes.xml (11/11/2026): as figuras das páginas de
    questão (radiografias, fotos, esquemas), com o título vindo do alt, para a
    busca de imagens. O sitemap-imagens.xml do blog é escrito à mão e fica como está."""
    from html import unescape
    from xml.sax.saxutils import escape

    linhas = []
    total = 0
    if DIR_QUESTOES.is_dir():
        for pasta in sorted(p for p in DIR_QUESTOES.iterdir() if p.is_dir()):
            for pagina in sorted(pasta.glob("*.html")):
                texto = pagina.read_text(encoding="utf-8")
                imagens = re.findall(r'<img src="\.\./\.\./imagens/([^"]+)" alt="([^"]*)"', texto)
                if not imagens:
                    continue
                blocos = "".join(
                    f"<image:image><image:loc>{escape(SITE + 'imagens/' + unescape(arquivo))}</image:loc>"
                    f"<image:title>{escape(unescape(alt))}</image:title></image:image>"
                    for arquivo, alt in imagens[:1000]
                )
                total += len(imagens)
                linhas.append(f"<url><loc>{SITE}questoes/{pasta.name}/{pagina.name}</loc>{blocos}</url>")
    xml = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
           *linhas, "</urlset>"]
    (DIR_PUBLICO / "sitemap-imagens-questoes.xml").write_text("\n".join(xml) + "\n", encoding="utf-8")
    return total


def data_do_acervo() -> str:
    """Data em que o acervo foi gerado. A data do arquivo não serve: no deploy
    todo arquivo acabou de ser baixado e teria a data de hoje."""
    try:
        gerado = json.loads(CAMINHO_INDICE.read_text(encoding="utf-8")).get("geradoEm", "")
        return dt.datetime.fromisoformat(gerado).date().isoformat()
    except (OSError, ValueError, AttributeError):
        return dt.date.today().isoformat()


def entrada(endereco: str, data: str, frequencia: str, prioridade: str) -> str:
    return (
        f"  <url><loc>{endereco}</loc><lastmod>{data}</lastmod>"
        f"<changefreq>{frequencia}</changefreq><priority>{prioridade}</priority></url>"
    )


def principal() -> int:
    data = data_do_acervo()
    urls = [entrada(SITE, data, "weekly", "1.0")]

    # Páginas de destino (gerar_paginas_destino.py): só as que existem, para
    # nunca anunciar um endereço 404. Prioridade alta: são as portas de entrada
    # para "banco de questões de ortopedia", "TEOT", "simulado TEOT" etc.
    for pasta, _ in PAGINAS_DESTINO:
        if (DIR_PUBLICO / pasta / "index.html").exists():
            urls.append(entrada(f"{SITE}{pasta}/", data, "weekly", "0.9"))
        else:
            print(f"aviso: public/{pasta}/ não existe — rode gerar_paginas_destino.py antes", file=sys.stderr)

    # Uma página por aula em vídeo (paginas_aulas_seo.py, 01/12/2026): /aulas-de-ortopedia/<slug>/.
    aulas = DIR_PUBLICO / "aulas-de-ortopedia"
    if aulas.exists():
        for pasta in sorted(p for p in aulas.iterdir() if (p / "index.html").exists()):
            urls.append(entrada(f"{SITE}aulas-de-ortopedia/{pasta.name}/", data, "weekly", "0.8"))

    # Uma página por edição de prova (gerar_provas_anteriores.py): /provas-anteriores/<prova>-<ano>/.
    provas_anteriores = DIR_PUBLICO / "provas-anteriores"
    if provas_anteriores.is_dir():
        for pasta in sorted(p for p in provas_anteriores.iterdir() if (p / "index.html").exists()):
            urls.append(entrada(f"{SITE}provas-anteriores/{pasta.name}/", data, "monthly", "0.8"))

    if DIR_QUESTOES.is_dir():
        urls.append(entrada(f"{SITE}questoes/", data, "weekly", "0.9"))
        for assunto in sorted(DIR_QUESTOES.glob("*.html")):
            if assunto.stem != "index":
                urls.append(entrada(f"{SITE}questoes/{assunto.name}", data, "weekly", "0.8"))
        for pasta in sorted(p for p in DIR_QUESTOES.iterdir() if p.is_dir()):
            for questao in sorted(pasta.glob("*.html")):
                urls.append(entrada(f"{SITE}questoes/{pasta.name}/{questao.name}", data, "monthly", "0.6"))
    else:
        print("aviso: public/questoes/ não existe — rode gerar_paginas_seo.py antes", file=sys.stderr)

    # Guias editoriais com propósito próprio entram somente depois de gerados;
    # assim uma execução parcial nunca anuncia páginas 404 no sitemap.
    if DIR_GUIAS.is_dir():
        try:
            guias = json.loads(ARQUIVO_GUIAS.read_text(encoding="utf-8"))
        except (OSError, ValueError, TypeError):
            guias = []
        if guias:
            # A página de índice declara /guias/ como canônica — nunca
            # anunciamos /guias/index.html, que seria uma duplicata.
            indice_data = max(g["atualizado_em"] for g in guias)
            urls.append(entrada(f"{SITE}guias/", indice_data, "monthly", "0.7"))
            for guia in guias:
                urls.append(entrada(f"{SITE}guias/{guia['arquivo']}", guia["atualizado_em"], "monthly", "0.7"))
        else:
            print("aviso: manifesto dos guias não existe — rode gerar_guias_seo.py antes", file=sys.stderr)

    # Resumos da Biblioteca (gerar_resumos_seo.py): só as pastas geradas, com a
    # data da biblioteca. Como nos guias, /resumos/ e /resumos/<id>/ são as
    # canônicas (nunca .../index.html).
    classificacoes = DIR_PUBLICO / "classificacoes-ortopedia"
    if (classificacoes / "index.html").exists():
        urls.append(entrada(f"{SITE}classificacoes-ortopedia/", data, "weekly", "0.8"))
        for pasta in sorted(p for p in classificacoes.iterdir() if (p / "index.html").exists()):
            urls.append(entrada(f"{SITE}classificacoes-ortopedia/{pasta.name}/", data, "monthly", "0.8"))

    if (DIR_RESUMOS / "index.html").exists():
        try:
            data_resumos = json.loads(INDICE_BIBLIOTECA.read_text(encoding="utf-8"))["geradoEm"][:10]
        except (OSError, ValueError, KeyError, TypeError):
            data_resumos = data
        urls.append(entrada(f"{SITE}resumos/", data_resumos, "weekly", "0.8"))
        for pasta in sorted(p for p in DIR_RESUMOS.iterdir() if (p / "index.html").exists()):
            urls.append(entrada(f"{SITE}resumos/{pasta.name}/", data_resumos, "monthly", "0.8"))
    else:
        print("aviso: public/resumos/ não existe — rode gerar_resumos_seo.py antes", file=sys.stderr)

    # Blog (09/11/2026): páginas escritas à mão em public/blog/ (não geradas), com a data de cada uma no
    # <meta property="article:modified_time">. /blog/ e /blog/<post>/ são as canônicas.
    dir_blog = DIR_PUBLICO / "blog"
    if (dir_blog / "index.html").exists():
        datas_blog = []
        for pasta in sorted(p for p in dir_blog.iterdir() if (p / "index.html").exists()):
            texto = (pasta / "index.html").read_text(encoding="utf-8")
            achado = re.search(r'article:modified_time" content="(\d{4}-\d{2}-\d{2})', texto)
            data_post = achado.group(1) if achado else data
            datas_blog.append(data_post)
            urls.append(entrada(f"{SITE}blog/{pasta.name}/", data_post, "monthly", "0.9"))
        urls.insert(1, entrada(f"{SITE}blog/", max(datas_blog, default=data), "weekly", "0.9"))
    xml = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', *urls, "</urlset>"]
    (DIR_PUBLICO / "sitemap.xml").write_text("\n".join(xml) + "\n", encoding="utf-8")
    (DIR_PUBLICO / "robots.txt").write_text(ROBOTS, encoding="utf-8")

    imagens = mapa_de_imagens_das_questoes()
    do_atlas = mapa_de_imagens_do_atlas()
    print(f"sitemap.xml: {len(urls)} endereços, lastmod {data}; sitemap-imagens-questoes.xml: {imagens} imagens; sitemap-imagens-atlas.xml: {do_atlas} imagens")
    return 0


if __name__ == "__main__":
    raise SystemExit(principal())
