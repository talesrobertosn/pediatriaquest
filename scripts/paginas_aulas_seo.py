"""
Páginas públicas das aulas em vídeo e da preparação para o TEOT e o TARO (pedido do Tales, 01/12/2026).

Por que existem. Os vídeos ficam em #/videos, atrás do hash e do JavaScript: para o Google, o site não tem
aula nenhuma. Quem procura "aula de ortopedia para residência", "curso de ortopedia R1" ou "como passar no
TEOT" não acha o Orto Questões. Estas páginas são HTML puro, geradas a cada deploy:

- /aulas-de-ortopedia/: o catálogo das aulas em vídeo, como cada aula é feita (pelo que mais cai, estudo
  ativo, interativa dentro do site) e os próximos temas da fila de produção.
- /aulas-de-ortopedia/<slug>/: uma página por aula, com o vídeo, os capítulos (com o minuto de cada um,
  marcados como Clip para o Google mostrar os "momentos importantes"), as questões que cada capítulo
  explica e o aviso de inteligência artificial.
- /como-passar-no-teot-e-taro/: o que estudar e o que mais cai, com o ano da preparação calculado no deploy.

Regras (Tales): nas páginas do Google a palavra é "aula" (01/12/2026: "que o Google entenda que nós também
temos aulas"); dentro do site continua "vídeo". Sem preço, sem total de questões do acervo, sem datas de
prova (sempre "confira o edital da SBOT"), sem data prometida para os próximos vídeos e nenhum nome de
outra marca ou curso. Tudo o que é número sai dos dados no deploy: aulas no ar (src/videoaulas/dados),
temas da fila (marketing/videos/FILA.md) e incidência (src/dados/incidencia.json).

Quem chama: gerar_paginas_destino.py (GERADORES_AULAS), com o mesmo cabeçalho, estilo e rodapé. A página de
cada aula é escrita aqui mesmo (escrever_paginas_das_aulas), porque fica um nível abaixo.
"""

from __future__ import annotations

import datetime as dt
import json
import re
import subprocess
from pathlib import Path

from gerar_paginas_destino import (
    CRIAR_CONTA, DIR_PUBLICO, DIR_TEMAS, ORGANIZACAO, RAIZ, SITE, barras, cabeca, carregar_taxonomia, chamada, esc,
    faq_html, heroi, ld_faq, ld_pagina, ler_json, num, relacionados, rodape,
)

PASTA_AULAS = "aulas-de-ortopedia"
PASTA_TEOT_TARO = "como-passar-no-teot-e-taro"
DIR_DADOS_VIDEOS = RAIZ / "src" / "videoaulas" / "dados"
ARQUIVO_FILA = RAIZ / "marketing" / "videos" / "FILA.md"

# Data e hora em que cada vídeo foi ao ar no YouTube (o Google pede uploadDate no VideoObject). Vídeo novo:
# o ideal é o JSON trazer "publicadoEm"; sem isso, usa a data do primeiro commit do arquivo de dados.
PUBLICADOS = {
    "eFJk3xSuigw": "2026-12-01T03:43:00-03:00",
    "fCQOG6wY1jo": "2026-12-01T19:45:36-03:00",
}

ESTILO_AULAS = """
.aul-grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(16rem,1fr));gap:1rem;padding:0;list-style:none}
.aul-card{background:var(--sup);border:1px solid var(--traco);border-radius:18px;overflow:hidden;display:flex;flex-direction:column}
.aul-card img{width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;display:block;background:#0f2a22}
.aul-card div{padding:.9rem 1rem 1.1rem}.aul-card h3{margin:.1rem 0 .35rem;font-size:1.05rem}
.aul-card p{margin:.2rem 0;font-size:.92rem;color:var(--texto2)}
.aul-video{position:relative;aspect-ratio:16/9;border-radius:18px;overflow:hidden;background:#0f2a22;margin-block:1.2rem}
.aul-video iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.aul-caps{list-style:none;padding:0;margin:0;display:grid;gap:.7rem}
.aul-caps li{background:var(--sup);border:1px solid var(--traco);border-radius:14px;padding:.75rem 1rem}
.aul-caps .t{font-variant-numeric:tabular-nums;font-weight:700;margin-right:.45rem}
.aul-caps small{display:block;margin-top:.3rem;color:var(--texto2)}
.aul-fila{columns:2 16rem;padding-left:1.2rem}.aul-fila li{margin:.2rem 0;break-inside:avoid}
"""

# ------------------------------------------------------------------ dados


def ano_da_preparacao(hoje: dt.date | None = None) -> int:
    """O ano para o qual a pessoa está se preparando. De outubro em diante, quem busca já pensa no ano seguinte
    (em dezembro de 2026, "TEOT 2027"); antes disso, no ano corrente."""
    hoje = hoje or dt.date.today()
    return hoje.year + 1 if hoje.month >= 10 else hoje.year


def turma_de_r1(hoje: dt.date | None = None) -> int:
    """A turma de R1 que procura curso agora: a residência começa em março, então de abril em diante a próxima
    turma é a do ano seguinte."""
    hoje = hoje or dt.date.today()
    return hoje.year + 1 if hoje.month >= 4 else hoje.year


def _data_do_commit(arquivo: Path) -> str | None:
    try:
        saida = subprocess.run(["git", "log", "--diff-filter=A", "--format=%cI", "--", str(arquivo)], cwd=RAIZ,
                               capture_output=True, text=True, timeout=20, check=False).stdout.split()
        return saida[-1] if saida else None
    except (OSError, subprocess.SubprocessError):
        return None


def _hms(segundos: float) -> str:
    s = int(round(segundos))
    h, resto = divmod(s, 3600)
    m, s = divmod(resto, 60)
    return f"{h}:{m:02d}:{s:02d}" if h else f"{m}:{s:02d}"


def _iso_duracao(segundos: float) -> str:
    s = int(round(segundos))
    h, resto = divmod(s, 3600)
    m, s = divmod(resto, 60)
    return "PT" + (f"{h}H" if h else "") + (f"{m}M" if m else "") + f"{s}S"


def _minutos(segundos: float) -> str:
    return f"{round(segundos / 60)} min"


def carregar_aulas() -> list[dict]:
    """As aulas que já estão no YouTube (com youtubeId), na ordem da fila de produção."""
    aulas = []
    for arquivo in sorted(DIR_DADOS_VIDEOS.glob("*.json")):
        if arquivo.name == "ligacoes.json":
            continue
        dados = ler_json(arquivo, None)
        if not dados or not dados.get("youtubeId") or not dados.get("capitulos"):
            continue
        caps = [c for c in dados["capitulos"] if not c.get("emProducao")]
        if not caps:
            continue
        dados["capitulos"] = caps
        dados["segundos"] = max(c["inicio"] + c["duracao"] for c in caps)
        dados["publicado"] = (dados.get("publicadoEm") or PUBLICADOS.get(dados["youtubeId"])
                              or _data_do_commit(arquivo) or dt.date.today().isoformat())
        aulas.append(dados)
    return sorted(aulas, key=lambda a: (a.get("fila", 999), a["slug"]))


def carregar_fila() -> list[dict]:
    """Linhas da fila de produção (marketing/videos/FILA.md): posição, área e assunto."""
    if not ARQUIVO_FILA.exists():
        return []
    fila = []
    for linha in ARQUIVO_FILA.read_text(encoding="utf-8").splitlines():
        partes = [p.strip() for p in linha.strip().strip("|").split("|")]
        if len(partes) < 4 or not partes[0].isdigit():
            continue
        assunto = re.sub(r"\s*\(vídeo \d+\)\s*$", "", partes[3])
        fila.append({"n": int(partes[0]), "area": partes[2], "assunto": assunto})
    return fila


def mapa_questoes() -> dict[str, dict]:
    """id da questão → assunto, rótulo da origem e se tem página pública."""
    mapa = {}
    for tema in carregar_taxonomia()["temas"]:
        dados = ler_json(DIR_TEMAS / f"{tema['slug']}.json", None) or {}
        for q in dados.get("questoes", []):
            origem = " ".join(filter(None, [q.get("prova"), str(q.get("ano") or "")])).strip()
            pagina = DIR_PUBLICO / "questoes" / tema["slug"] / f"{q['id']}.html"
            mapa[q["id"]] = {
                "tema": tema["slug"], "tema_nome": tema["nome"],
                "subtema": (q.get("subtemas") or [tema["nome"]])[0],
                "origem": origem if not q.get("simulado") else "simulado",
                "pagina": f"questoes/{tema['slug']}/{q['id']}.html" if pagina.exists() else "",
            }
    return mapa


def nomes_das_areas() -> dict[str, str]:
    return {t["slug"]: t["nome"] for t in carregar_taxonomia()["temas"]}


def _min(texto: str) -> str:
    """Primeira letra minúscula, para o nome do tema no meio da frase (preserva siglas e nomes próprios)."""
    if len(texto) > 1 and texto[1].isupper():
        return texto
    return texto[:1].lower() + texto[1:]


def _provas(aula: dict) -> str:
    provas = aula.get("provas") or ["TEOT", "TARO"]
    return " e ".join(provas) if len(provas) <= 2 else ", ".join(provas[:-1]) + " e " + provas[-1]


def _miniatura(aula: dict) -> str:
    """Quadro do primeiro capítulo depois da abertura, no próprio site; senão, a capa do YouTube."""
    for cap in aula["capitulos"][1:] + aula["capitulos"][:1]:
        if cap.get("miniatura") and (DIR_PUBLICO / "videoaulas" / aula["slug"] / cap["miniatura"]).exists():
            return f"videoaulas/{aula['slug']}/{cap['miniatura']}"
    return ""


def _capa_youtube(aula: dict) -> str:
    return f"https://i.ytimg.com/vi/{aula['youtubeId']}/hqdefault.jpg"


def _descricao_aula(aula: dict) -> str:
    caps = [c["titulo"] for c in aula["capitulos"] if c["titulo"].lower() not in ("abertura", "revisão e questões")]
    return (f"Aula de {_min(aula['titulo'])} para o {_provas(aula)}, em {len(aula['capitulos'])} capítulos "
            f"({_minutos(aula['segundos'])}): " + ", ".join(caps[:6]) + ". Com as questões de prova que cada capítulo explica.")


def video_ld(aula: dict) -> dict:
    url = f"{SITE}{PASTA_AULAS}/{aula['slug']}/"
    assistir = f"https://www.youtube.com/watch?v={aula['youtubeId']}"
    miniaturas = [_capa_youtube(aula)] + ([SITE + _miniatura(aula)] if _miniatura(aula) else [])
    return {
        "@context": "https://schema.org",
        "@type": "VideoObject",
        "@id": url + "#video",
        "name": f"Aula de {_min(aula['titulo'])} para o {_provas(aula)}",
        "description": _descricao_aula(aula),
        "thumbnailUrl": miniaturas,
        "uploadDate": aula["publicado"],
        "duration": _iso_duracao(aula["segundos"]),
        "embedUrl": f"https://www.youtube.com/embed/{aula['youtubeId']}",
        "url": url,
        "inLanguage": "pt-BR",
        "isFamilyFriendly": True,
        "learningResourceType": "Aula em vídeo",
        "educationalLevel": "Residência médica em ortopedia e traumatologia",
        "about": [aula["titulo"]] + list(aula.get("subtemas") or []),
        "publisher": {k: v for k, v in ORGANIZACAO.items() if k != "@context"},
        "potentialAction": {"@type": "WatchAction", "target": assistir},
        "hasPart": [
            {
                "@type": "Clip",
                "name": cap["titulo"],
                "startOffset": int(cap["inicio"]),
                "endOffset": int(cap["inicio"] + cap["duracao"]),
                "url": f"{assistir}&t={int(cap['inicio'])}s",
            }
            for cap in aula["capitulos"]
        ],
    }


def _ld_migalhas(*itens: tuple[str, str]) -> dict:
    return {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": i, "name": nome, "item": f"{SITE}{caminho}"}
            for i, (nome, caminho) in enumerate((("Orto Questões", ""),) + itens, start=1)
        ],
    }


def _cartoes_aulas(aulas: list[dict], prefixo: str) -> str:
    itens = []
    for a in aulas:
        mini = _miniatura(a)
        img = (f'<img src="{prefixo}../{mini}" alt="Quadro da aula de {esc(_min(a["titulo"]))}" width="640" height="360" loading="lazy">'
               if mini else f'<img src="{_capa_youtube(a)}" alt="Capa da aula de {esc(_min(a["titulo"]))}" width="480" height="360" loading="lazy">')
        itens.append(
            f'<li class="aul-card">{img}<div><h3><a href="{prefixo}{a["slug"]}/">{esc(a["titulo"])}</a></h3>'
            f'<p>{esc(_provas(a))} · {len(a["capitulos"])} capítulos · {_minutos(a["segundos"])}</p></div></li>'
        )
    return f'<ul class="aul-grade">{"".join(itens)}</ul>'


# ------------------------------------------------------------------ textos comuns

COMO_E_FEITA = """<section id="como-e-feita"><h2>Como cada aula é feita</h2><div class="cartoes">
<div class="cartao"><span class="n">1</span><h3>O tema vem do que mais cai</h3><p>A ordem das aulas segue o número de questões oficiais do TEOT e do TARO sobre cada assunto. O que a banca mais cobra entra primeiro.</p></div>
<div class="cartao"><span class="n">2</span><h3>O conteúdo vem do livro</h3><p>Cada aula segue o resumo do capítulo de referência, na ordem do livro, com as figuras dele. Todo ponto que já caiu em prova aparece marcado na tela.</p></div>
<div class="cartao"><span class="n">3</span><h3>Feita para ensinar a fazer prova</h3><p>Casos, mito ou verdade, desafios de dez segundos e erros clássicos: o raciocínio da questão, não só a teoria.</p></div>
<div class="cartao"><span class="n">4</span><h3>Capítulos curtos</h3><p>Uma aula de cerca de uma hora dividida em capítulos de poucos minutos, para caber entre um plantão e outro.</p></div>
</div></section>"""

ESTUDO_ATIVO = """<section id="estudo-ativo"><h2>Estudo ativo, não passivo</h2>
<p>Assistir a uma aula inteira sem parar dá a sensação de que você aprendeu, mas é estudo passivo: o conteúdo parece familiar e some
em poucas semanas. O que fixa é <strong>buscar a resposta na memória</strong>. Por isso as aulas do Orto Questões são feitas para serem
interrompidas: dentro do site, cada capítulo mostra as questões de prova que ele explica, e você responde logo depois de ver o assunto.</p>
<ul class="lista">
<li><strong>Questões em cada capítulo</strong>: as questões reais do TEOT e do TARO sobre aquele trecho, com o comentário de cada alternativa.</li>
<li><strong>O resumo do tema ao lado</strong>: o mesmo capítulo do livro em texto, para revisar sem voltar o vídeo.</li>
<li><strong>Busca dentro da aula</strong>: procure uma frase dita e vá direto ao segundo em que ela aparece.</li>
<li><strong>Continuar de onde parou</strong>: o progresso fica salvo na sua conta, no celular e no computador.</li>
</ul>
<p>É uma aula interativa dentro da plataforma, pensada para não virar mais tempo de tela solta no celular. Para o método por trás disso,
veja <a href="{raiz}blog/como-estudar-por-questoes/">como estudar por questões</a>.</p></section>"""

AVISO_IA = """<section id="inteligencia-artificial"><h2>Como as aulas são produzidas</h2>
<p>As aulas são produzidas com <strong>inteligência artificial</strong> a partir dos resumos do Orto Questões, que por sua vez são escritos
a partir dos livros de referência da prova. A narração é feita por voz sintética, e o aviso está na página de cada vídeo e na descrição do YouTube. É isso que permite cobrir
tema por tema, na ordem do que mais cai. As aulas servem de guia para revisar e treinar: estude sempre pelo livro.
<a href="{raiz}sobre/">Saiba mais sobre o Orto Questões</a>.</p></section>"""


# ------------------------------------------------------------------ /aulas-de-ortopedia/


def pagina_aulas(d: dict) -> tuple[str, dict]:
    pasta = PASTA_AULAS
    aulas = carregar_aulas()
    fila = carregar_fila()
    no_ar = {a.get("fila") for a in aulas}
    proximos = [f for f in fila if f["n"] not in no_ar]
    titulo = "Aulas de ortopedia em vídeo para a residência: TEOT e TARO | Orto Questões"
    descricao = ("Aulas de ortopedia em vídeo para a residência, tema por tema, pelo que mais cai no TEOT e no TARO, com as "
                 "questões de prova de cada capítulo.")
    qtd = len(aulas)
    faq = [
        ("O Orto Questões tem aulas de ortopedia?",
         f"Tem. São aulas em vídeo por tema, para a residência de ortopedia e para o TEOT e o TARO. Hoje {'há ' + num(qtd) + ' aulas' if qtd != 1 else 'há 1 aula'} no ar, "
         "e as próximas entram conforme ficam prontas, pela ordem do que mais cai na prova. Junto delas ficam o banco de questões comentadas, "
         "os resumos, a revisão espaçada e o cronograma."),
        ("As aulas cobrem todos os temas da ortopedia?",
         f"A fila de produção tem {num(len(fila))} temas, ordenados pelo número de questões oficiais de cada um. Ainda não estão todos prontos: "
         "cada aula entra no site e no YouTube assim que fica pronta, sem data prometida."),
        ("Onde eu assisto?",
         "No site, onde cada capítulo vem com as questões que ele explica e o progresso fica salvo, ou no canal do Orto Questões no YouTube."),
        ("Servem para quem está no R1?",
         "Servem. Os temas começam pelo que mais cai, que é também o que aparece cedo no plantão. No R1, uma aula por semana com as questões "
         "do tema já forma a base para o TARO e o TEOT."),
        ("As aulas são feitas com inteligência artificial?",
         "Sim, a partir dos resumos do Orto Questões, escritos a partir dos livros de referência. Cada vídeo traz esse aviso. Use as aulas como guia "
         "e estude sempre pelo livro."),
        ("O Orto Questões é um curso de ortopedia?",
         "Não é um curso com turma e calendário. É uma plataforma de estudo ativo: aulas em vídeo por tema, questões oficiais comentadas, resumos, "
         "revisão espaçada e cronograma. Pode ser usado sozinho, com a bibliografia ou junto de um curso."),
    ]
    ld = ld_pagina(pasta, titulo, descricao, "Aulas de ortopedia", d["data"],
                   ["Aulas de ortopedia", "Residência em ortopedia", "TEOT", "TARO"], tipo="CollectionPage")
    ld.append({
        "@context": "https://schema.org",
        "@type": "ItemList",
        "name": "Aulas de ortopedia em vídeo do Orto Questões",
        "numberOfItems": qtd,
        "itemListElement": [
            {"@type": "ListItem", "position": i, "url": f"{SITE}{pasta}/{a['slug']}/", "name": f"Aula de {_min(a['titulo'])}"}
            for i, a in enumerate(aulas, start=1)
        ],
    })
    ld.append(ld_faq(faq))
    corpo = [cabeca(pasta, titulo, descricao, ld, ESTILO_AULAS)]
    corpo.append(heroi(
        "Aulas em vídeo",
        "Aulas de ortopedia <em>feitas pelo que mais cai</em> no TEOT e no TARO",
        "Aulas em vídeo para a residência de ortopedia, tema por tema, com capítulos curtos, as figuras dos livros e as questões de prova "
        "de cada trecho para você responder logo depois. Estudo ativo, dentro do site.",
        "Aulas de ortopedia",
        [("Assistir no site", "../#/videos", "principal"), ("Criar conta grátis", CRIAR_CONTA, "claro")],
        ["Pela ordem do que mais cai", "Questões em cada capítulo", "Capítulos curtos"],
    ))
    if aulas:
        corpo.append(f'<section id="no-ar"><h2>Aulas no ar</h2><p class="sub">Cada aula tem uma página com os capítulos e as questões '
                     f'que ela explica.</p>{_cartoes_aulas(aulas, "")}</section>')
    corpo.append(COMO_E_FEITA)
    corpo.append(ESTUDO_ATIVO.format(raiz="../"))
    if proximos:
        itens = "".join(f"<li>{esc(f['assunto'])} <span class='sub'>· {esc(f['area'])}</span></li>" for f in proximos[:12])
        corpo.append(f"""<section id="proximas"><h2>Próximos temas</h2>
<p class="sub">A ordem de produção hoje, do assunto com mais questões oficiais para o com menos. As aulas entram conforme ficam prontas;
no site, o botão "Avise-me" de cada tema avisa quando a aula chegar.</p><ol class="aul-fila">{itens}</ol>
<p class="sub">A fila tem {num(len(fila))} temas ao todo.</p></section>""")
    corpo.append(AVISO_IA.format(raiz="../"))
    corpo.append(faq_html(faq))
    corpo.append(chamada("Assista a uma aula e responda as questões dela", "Crie a conta grátis para salvar o progresso e treinar as questões de cada capítulo."))
    corpo.append(relacionados(pasta, [
        (f"../{PASTA_TEOT_TARO}/", "Como passar no TEOT e no TARO", "O que estudar e o que mais cai."),
        ("../blog/aulas-de-ortopedia-para-residencia/", "Como são as aulas do Orto Questões", "O método, no blog."),
    ]))
    corpo.append(rodape())
    return "\n".join(corpo), {"pasta": pasta, "titulo": titulo, "descricao": descricao, "faq": faq}


# ------------------------------------------------------------------ /aulas-de-ortopedia/<slug>/


def pagina_aula(aula: dict, todas: list[dict], questoes: dict[str, dict], areas: dict[str, str]) -> str:
    """Página de uma aula. Escrita com os links de um nível (../) e depois ajustada para dois (../../)."""
    caminho = f"{PASTA_AULAS}/{aula['slug']}"
    provas = _provas(aula)
    nome = aula["titulo"]
    titulo = f"Aula de {_min(nome)}: {provas} | Orto Questões"
    descricao = _descricao_aula(aula)
    if len(descricao) > 158:
        descricao = descricao[:155].rsplit(" ", 1)[0].rstrip(",:;") + "…"
    area = aula.get("area") or ""
    area_nome = areas.get(area, "")
    assistir_site = f"../#/videos/{aula['slug']}"
    faq = [
        (f"O que a aula de {_min(nome)} cobre?",
         "Os capítulos são: " + "; ".join(c["titulo"] for c in aula["capitulos"]) + "."),
        ("Onde estão as questões da aula?",
         "No site, cada capítulo mostra as questões do TEOT e do TARO que ele explica, com o comentário de cada alternativa. "
         "Nesta página, a lista de cada capítulo leva à questão."),
        ("A aula é feita com inteligência artificial?",
         "Sim, a partir do resumo do Orto Questões sobre o tema, escrito a partir do livro de referência. Use a aula como guia e estude pelo livro."),
    ]
    ld = [video_ld(aula),
          _ld_migalhas(("Aulas de ortopedia", f"{PASTA_AULAS}/"), (f"Aula de {_min(nome)}", f"{caminho}/")),
          ld_faq(faq)]
    corpo = [cabeca(PASTA_AULAS, titulo, descricao, ld, ESTILO_AULAS)]
    # cabeca() aponta o canonical e o og:url para a pasta do catálogo; aqui eles são desta aula.
    corpo[0] = corpo[0].replace(f'href="{SITE}{PASTA_AULAS}/"', f'href="{SITE}{caminho}/"').replace(
        f'content="{SITE}{PASTA_AULAS}/"', f'content="{SITE}{caminho}/"')
    corpo.append(f"""<div class="heroi"><div class="env">
<nav class="migalhas" aria-label="Você está em"><a href="../">Orto Questões</a> › <a href="../{PASTA_AULAS}/">Aulas de ortopedia</a> › {esc(nome)}</nav>
<p class="selo">Aula em vídeo · {esc(area_nome or provas)}</p>
<h1>Aula de {esc(_min(nome))} <em>para o {esc(provas)}</em></h1>
<p class="lide">{len(aula['capitulos'])} capítulos, {_minutos(aula['segundos'])}, com as figuras do livro e as questões de prova de cada trecho.
No site, você responde as questões de cada capítulo logo depois de assistir.</p>
<div class="acoes"><a class="botao principal" href="{assistir_site}">Assistir com as questões</a><a class="botao claro" href="https://www.youtube.com/watch?v={esc(aula['youtubeId'])}">Ver no YouTube</a></div>
</div></div>
<main class="env">""")
    corpo.append(f'<div class="aul-video"><iframe src="https://www.youtube-nocookie.com/embed/{esc(aula["youtubeId"])}" '
                 f'title="Aula de {esc(_min(nome))}" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" '
                 f'referrerpolicy="strict-origin-when-cross-origin"></iframe></div>')
    itens = []
    for cap in aula["capitulos"]:
        links = []
        for qid in cap.get("questoes") or []:
            q = questoes.get(qid)
            if not q:
                continue
            rotulo = q["subtema"] + (f" ({q['origem']})" if q["origem"] else "")
            links.append(f'<a href="../{q["pagina"]}">{esc(rotulo)}</a>' if q["pagina"] else esc(rotulo))
        extra = f"<small>Questões: {', '.join(links)}</small>" if links else ""
        itens.append(f'<li><a class="t" href="https://www.youtube.com/watch?v={esc(aula["youtubeId"])}&amp;t={int(cap["inicio"])}s">'
                     f'{_hms(cap["inicio"])}</a>{esc(cap["titulo"])}{extra}</li>')
    corpo.append(f'<section id="capitulos"><h2>Capítulos da aula</h2><ol class="aul-caps">{"".join(itens)}</ol></section>')
    total_q = len({q for c in aula["capitulos"] for q in (c.get("questoes") or []) if q in questoes})
    treino = f"../#/treinar?temas={area}" if area else "../#/treinar"
    corpo.append(f"""<section><h2>Depois da aula, treine o tema</h2>
<p>Esta aula explica {num(total_q)} questões de prova. Depois de assistir, faça um bloco curto
{'de ' + esc(_min(area_nome)) if area_nome else 'do tema'} e deixe a revisão espaçada trazer de volta o que você errou.</p>
<div class="acoes"><a class="botao principal" href="{treino}">Treinar {esc(_min(area_nome)) if area_nome else 'o tema'}</a>
{f'<a class="botao cheio" href="../questoes/{area}.html">Questões de {esc(_min(area_nome))}</a>' if area_nome and (DIR_PUBLICO / "questoes" / f"{area}.html").exists() else ''}</div></section>""")
    outras = [a for a in todas if a["slug"] != aula["slug"]]
    if outras:
        corpo.append(f'<section><h2>Outras aulas</h2>{_cartoes_aulas(outras, "../" + PASTA_AULAS + "/")}</section>')
    corpo.append(AVISO_IA.format(raiz="../"))
    corpo.append(faq_html(faq))
    corpo.append(chamada("Assista com as questões de cada capítulo", "Crie a conta grátis para responder as questões da aula e salvar o progresso."))
    corpo.append(rodape())
    texto = "\n".join(corpo)
    # Um nível abaixo: todo link relativo "../" vira "../../".
    return re.sub(r'(href|src)="\.\./', r'\1="../../', texto)


def escrever_paginas_das_aulas() -> list[str]:
    """Escreve /aulas-de-ortopedia/<slug>/index.html de cada aula no ar e apaga as que saíram."""
    aulas = carregar_aulas()
    questoes = mapa_questoes()
    areas = nomes_das_areas()
    raiz = DIR_PUBLICO / PASTA_AULAS
    raiz.mkdir(parents=True, exist_ok=True)
    feitas = []
    for aula in aulas:
        pasta = raiz / aula["slug"]
        pasta.mkdir(parents=True, exist_ok=True)
        (pasta / "index.html").write_text(pagina_aula(aula, aulas, questoes, areas), encoding="utf-8")
        feitas.append(aula["slug"])
    for velha in raiz.iterdir():
        if velha.is_dir() and velha.name not in feitas and (velha / "index.html").exists():
            (velha / "index.html").unlink()
            if not any(velha.iterdir()):
                velha.rmdir()
    return feitas


# ------------------------------------------------------------------ /como-passar-no-teot-e-taro/


def pagina_teot_taro(d: dict) -> tuple[str, dict]:
    pasta = PASTA_TEOT_TARO
    ano = ano_da_preparacao()
    titulo = f"Como passar no TEOT e no TARO em {ano}: o que estudar e o que mais cai | Orto Questões"
    descricao = (f"Como se preparar para o TEOT e o TARO em {ano}: o que mais cai por área, as provas anteriores no tempo, "
                 "um plano do R1 ao R3 e os erros que mais custam pontos.")
    aulas = carregar_aulas()
    faq = [
        ("Qual a diferença entre o TEOT e o TARO?",
         "O TARO é a avaliação anual da SBOT aplicada aos residentes de ortopedia; o TEOT é o exame do título de especialista. Os dois cobram "
         "a ortopedia e traumatologia geral, então o treino de um serve para o outro."),
        (f"Quando é a prova do TEOT em {ano}?",
         "As datas, as etapas e a bibliografia são publicadas pela SBOT no edital de cada ano. Confira sempre o edital vigente: o Orto Questões não divulga datas."),
        ("O que mais cai no TEOT?",
         "Trauma, ortopedia pediátrica, mão, ombro e cotovelo e coluna estão sempre entre as áreas com mais questões. A contagem completa, área por "
         "área, está nesta página e é recalculada a cada atualização do acervo."),
        ("Quantas provas anteriores fazer?",
         "Todas as do TEOT dos últimos anos, de preferência no tempo da prova, e as do TARO desde o R1. Mais importante do que o número é revisar "
         "cada erro até conseguir explicar a resposta em uma frase."),
        ("Dá para passar estudando só por questões?",
         "Questões mostram o que você sabe usar e o que falta, mas não ensinam um tema do zero. O melhor resultado vem de ler pouco (o resumo ou a aula "
         "do tema), testar muito e revisar os erros."),
    ]
    ld = ld_pagina(pasta, titulo, descricao, "Como passar no TEOT e no TARO", d["data"], ["TEOT", "TARO", "Residência em ortopedia", "SBOT"])
    ld.append(ld_faq(faq))
    corpo = [cabeca(pasta, titulo, descricao, ld, ESTILO_AULAS)]
    corpo.append(heroi(
        f"TEOT e TARO · preparação {ano}",
        f"Como passar no TEOT e no TARO em {ano}: <em>o que estudar primeiro</em>",
        "A prova cobra a ortopedia inteira, mas não por igual. Comece pelo que mais cai, treine com as provas anteriores no tempo e revise "
        "os erros até eles virarem acertos. Aqui está o caminho, com os números do acervo.",
        "Como passar no TEOT e no TARO",
        [("Treinar provas do TEOT", "../provas-anteriores/", "principal"), ("Criar conta grátis", CRIAR_CONTA, "claro")],
        ["O que mais cai primeiro", "Provas no tempo", "Revisão dos erros"],
    ))
    corpo.append("""<section><h2>O que é cada prova</h2>
<p>O <strong>TEOT</strong> é o exame da SBOT para o Título de Especialista em Ortopedia e Traumatologia, em geral feito no fim da residência.
O <strong>TARO</strong> é a avaliação anual da SBOT aplicada aos residentes. As duas cobram a mesma ortopedia, por isso o TARO de cada ano é o
melhor diagnóstico de quanto falta para o TEOT. <a href="../teot/">Veja como o TEOT se organiza</a>.</p>
<div class="aviso"><p><strong>Confira sempre o edital do ano.</strong> Datas, etapas, requisitos e bibliografia são definidos pela SBOT a cada edição.</p></div></section>""")
    inc = d["incidencia"]
    if inc.get("areas"):
        areas = sorted(inc["areas"], key=lambda a: -a["n"])
        corpo.append(f"""<section><h2>O que mais cai, área por área</h2>
<p class="sub">Questões das provas oficiais do acervo (TEOT, TARO e outras), sem cópias, sem anuladas e sem questões autorais.</p>
{barras([(a["nome"], a["n"], f"../questoes/{a['slug']}.html" if (DIR_PUBLICO / "questoes" / f"{a['slug']}.html").exists() else "") for a in areas])}
</section>""")
        if inc.get("top"):
            nomes_area = {a["id"]: a["nome"] for a in inc["areas"]}
            top = "".join(f"<li>{esc(t['nome'])} <span class='sub'>· {esc(nomes_area.get(t['area'], ''))}, {num(t['n'])} questões</span></li>"
                          for t in inc["top"][:15])
            corpo.append(f'<section><h2>Os assuntos campeões</h2><ol class="lista">{top}</ol>'
                         '<p style="margin-top:.8rem"><a href="../guias/temas-que-mais-caem-no-teot.html">Os temas que mais caem, em detalhe</a></p></section>')
    corpo.append("""<section><h2>O caminho em cinco passos</h2><div class="cartoes">
<div class="cartao"><span class="n">1</span><h3>Comece pelo que mais cai</h3><p>Os primeiros assuntos da lista acima valem mais pontos do que temas raros. Estude-os primeiro e volte a eles.</p></div>
<div class="cartao"><span class="n">2</span><h3>Leia pouco, teste muito</h3><p>O resumo ou a aula do tema, e logo depois um bloco de questões dele. Ler o comentário de cada alternativa é parte do estudo.</p></div>
<div class="cartao"><span class="n">3</span><h3>Provas anteriores no tempo</h3><p>Uma prova inteira do TEOT ou do TARO, cronometrada, mostra o ritmo do dia e onde você perde pontos.</p></div>
<div class="cartao"><span class="n">4</span><h3>Revise os erros</h3><p>A revisão espaçada traz de volta o que você errou, chutou ou ficou em dúvida, no dia certo.</p></div>
<div class="cartao"><span class="n">5</span><h3>Simulado todo mês</h3><p>Um simulado mensal mede a evolução e treina a resistência para uma prova longa.</p></div>
</div></section>""")
    corpo.append("""<section><h2>Do R1 ao R3</h2><div class="tabela"><table><thead><tr><th>Ano</th><th>Foco</th><th>Como medir</th></tr></thead><tbody>
<tr><td><strong>R1</strong></td><td>Conceitos básicos, trauma e exame físico; o hábito de estudar em blocos curtos.</td><td>O TARO do ano, como diagnóstico.</td></tr>
<tr><td><strong>R2</strong></td><td>As subespecialidades no ritmo dos estágios, pelo que mais cai em cada uma.</td><td>Provas anteriores por assunto e o TARO.</td></tr>
<tr><td><strong>R3</strong></td><td>Provas do TEOT no tempo, revisão do caderno de erros e os temas campeões de novo.</td><td>Simulados mensais e as provas completas.</td></tr>
</tbody></table></div>
<p class="sub" style="margin-top:.8rem">Para o plano detalhado de cada ano, veja <a href="../guias/como-estudar-para-o-teot-r1-r2-r3.html">como estudar para o TEOT no R1, R2 e R3</a>
e o <a href="../guias/cronograma-de-estudo-para-o-teot.html">cronograma de estudo para o TEOT</a>.</p></section>""")
    if aulas:
        corpo.append(f"""<section><h2>Aulas dos temas que mais caem</h2>
<p>As aulas em vídeo do Orto Questões seguem a mesma ordem: do assunto com mais questões oficiais para o com menos. Cada capítulo traz as
questões que ele explica. <a href="../{PASTA_AULAS}/">Ver todas as aulas</a>.</p>{_cartoes_aulas(aulas, "../" + PASTA_AULAS + "/")}</section>""")
    corpo.append("""<section><h2>Os erros que mais custam pontos</h2><ul class="lista">
<li>Deixar as provas anteriores para o último mês, quando não dá mais tempo de corrigir o rumo.</li>
<li>Estudar só o estágio do momento e chegar ao R3 sem ter visto metade da ortopedia.</li>
<li>Fazer muitas questões e não ler o comentário das alternativas erradas.</li>
<li>Medir o progresso só pelo percentual de acerto, sem olhar quais temas puxam a nota para baixo.</li>
</ul></section>""")
    corpo.append(faq_html(faq))
    corpo.append(chamada(f"Comece hoje a preparação para {ano}", "Crie a conta grátis e faça uma prova anterior do TEOT ou do TARO, no modo estudo ou no tempo."))
    corpo.append(relacionados(pasta, [
        (f"../{PASTA_AULAS}/", "Aulas de ortopedia em vídeo", "Pelo que mais cai, com as questões de cada capítulo."),
        ("../guias/temas-que-mais-caem-no-teot.html", "Temas que mais caem no TEOT", "Áreas e assuntos campeões, com os números."),
    ]))
    corpo.append(rodape())
    return "\n".join(corpo), {"pasta": pasta, "titulo": titulo, "descricao": descricao, "faq": faq}


def _todas_as_aulas(d: dict) -> tuple[str, dict]:
    """Gerador do catálogo que também escreve as páginas de cada aula (um nível abaixo)."""
    texto, meta = pagina_aulas(d)
    escrever_paginas_das_aulas()
    return texto, meta


GERADORES_AULAS = [_todas_as_aulas, pagina_teot_taro]
