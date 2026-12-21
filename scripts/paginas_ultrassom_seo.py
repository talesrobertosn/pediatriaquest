"""
Página pública do Ultrassom (pedido do Tales, 04/12/2026: "deve ser anexada ao Google"). O aplicativo roda por hash
(#/ultrassom) e o Google descarta o fragmento; esta página é HTML de verdade em /simulador-de-ultrassom/, para quem
procura "simulador de ultrassom", "ultrassom musculoesquelético" ou "sonoanatomia" sem conhecer o Orto Questões.
Chamada por gerar_paginas_destino.py (mesmo cabeçalho, estilo e rodapé); entra no sitemap pela lista PAGINAS_EXTRAS
de lá e as capturas entram no sitemap-imagens-atlas.xml (gerar_sitemap.py).

Regras: só o que o simulador faz de verdade, texto próprio, nenhuma outra marca, nenhum valor normal sem fonte. Os
números (regiões, cortes, patologias, procedimentos, manobras) vêm de src/ultrassom/numeros.ts, que o teste
fixtures/testar_ultrassom.mjs confere contra as regiões. As imagens são prints do próprio simulador
(public/ultrassom/hub/, scripts/ultrassom/hub_imagens.py).
"""

from __future__ import annotations

import re

from gerar_paginas_destino import DIR_PUBLICO, SITE, cabeca, chamada, esc, faq_html, heroi, ld_faq, ld_pagina, ld_recurso, rodape
from paginas_atlas_seo import ESTILO_ATLAS, ESTILO_GALERIA, SCRIPT_GALERIA

PASTA = "simulador-de-ultrassom"
HUB = "ultrassom/hub/"
APP = "../#/ultrassom"
RAIZ = DIR_PUBLICO.parent

ESTILO_US = """
.us-regioes{display:grid;grid-template-columns:repeat(auto-fill,minmax(14rem,1fr));gap:.8rem;padding:0;list-style:none}
.us-regioes li{background:var(--sup);border:1px solid var(--traco);border-radius:14px;overflow:hidden}
.us-regioes img{display:block;width:100%;height:auto;aspect-ratio:4/3;object-fit:cover;background:#000}
.us-regioes div{padding:.65rem .8rem .8rem}.us-regioes h3{margin:0 0 .25rem;font-size:1.02rem}
.us-regioes p{margin:0;font-size:.9rem;line-height:1.45;color:var(--texto2)}
.us-numeros{display:flex;flex-wrap:wrap;gap:.6rem;padding:0;list-style:none;margin:1rem 0 0}
.us-numeros li{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:12px;padding:.45rem .8rem;color:#dedfcc;font-size:.9rem}
.us-numeros b{display:block;color:#fff;font-size:1.35rem;line-height:1.1}
.atl-vitrine.us-vitrine{grid-template-columns:minmax(0,1fr) minmax(0,1.5fr)}
.us-vitrine img{max-height:none;border-radius:14px;filter:none;box-shadow:0 14px 34px rgba(0,0,0,.4)}
@media (max-width:44rem){.atl-vitrine.us-vitrine{grid-template-columns:1fr}}
"""

# Nome, o que se vê (o mesmo texto da página do aplicativo, src/paginas/UltrassomHub.tsx) e o id da região.
REGIOES = [
    ("ombro", "Ombro", "Manguito rotador, cabeça longa do bíceps, acromioclavicular e plexo braquial."),
    ("cotovelo", "Cotovelo", "Epicôndilos, bíceps distal, nervo ulnar no túnel cubital e os recessos."),
    ("punho", "Punho", "Túnel do carpo, canal de Guyon, compartimentos extensores e escafossemilunar."),
    ("mao", "Mão", "Flexores e polia A1, flexor longo do polegar e colateral ulnar do polegar."),
    ("quadril", "Quadril", "Recesso anterior, feixe femoral, trocânter, lábio e nervo isquiático."),
    ("coxa", "Coxa", "Origem dos isquiotibiais, reto femoral e nervo isquiático na coxa."),
    ("joelho", "Joelho", "Quadríceps e patelar, colaterais, meniscos, fossa poplítea e pata de ganso."),
    ("perna", "Panturrilha", "Gastrocnêmio medial nos dois eixos e o plantar delgado."),
    ("tornozelo", "Tornozelo", "Calcâneo, talofibular anterior, fibulares, túnel do tarso e sindesmose."),
    ("pe", "Pé", "Fáscia plantar, espaço de Morton e placa plantar do segundo dedo."),
    ("quadril-bebe", "Quadril do bebê", "O plano padrão de Graf, do tipo I ao III, com as linhas e os ângulos."),
    ("pescoco", "Pescoço", "Tireoide, carótida, jugular e vago e o plexo braquial interescalênico."),
    ("abdome", "Abdome", "Fígado e vesícula, rins, baço, pâncreas, aorta, cava e porta."),
    ("pelve", "Pelve", "Bexiga, próstata, vasos ilíacos e o nervo femoral no iliopsoas."),
    ("efast", "e-FAST", "As seis janelas do trauma, sem e com líquido livre."),
    ("obstetricia", "Obstetrícia", "Feto de 14 a 34 semanas: cabeça, coração, abdome, fêmur e placenta."),
]

# Capturas da galeria: arquivo em public/ultrassom/hub/, alt e legenda (o que o Google Imagens lê).
IMAGENS = {
    "tela": ("Simulador de ultrassom online aberto no ombro: cortes clássicos e controles, o ombro em 3D com o transdutor e a imagem do supraespinal no eixo longo",
             "O simulador inteiro: à esquerda os cortes e os controles, no meio o corpo em 3D com o transdutor, à direita o monitor do aparelho."),
    "transdutor": ("Transdutor linear encostado no ombro em 3D, com o plano do feixe de ultrassom atravessando o deltoide",
                   "O transdutor no corpo em 3D: deslizar, girar, inclinar e balançar, como no exame."),
    "monitor-ultrassom": ("Imagem de ultrassom do tendão supraespinal no eixo longo sobre a cabeça do úmero, no simulador",
                          "A imagem sai de um motor físico: eco, sombra acústica, reforço posterior e anisotropia."),
    "monitor-juntos": ("Corte de ultrassom do ombro com a ilustração anatômica por cima: deltoide, bolsa subdeltoidea, supraespinal e úmero",
                       "Modo Juntos: a ilustração anatômica do mesmo plano sobre a imagem, com o nome de cada estrutura."),
    "monitor-ilustracao": ("Ilustração anatômica do corte do ombro no mesmo plano do transdutor, com os tecidos coloridos",
                           "Modo Ilustração: o corte anatômico exato do plano do feixe."),
    "patologia": ("Ultrassom de derrame articular do joelho: recesso suprapatelar distendido por líquido anecoico no simulador",
                  "Patologias: troque o paciente normal pelo doente, como no derrame do joelho, com o recesso suprapatelar cheio de líquido."),
    "doppler": ("Doppler colorido do feixe femoral no simulador de ultrassom: artéria e veia femorais em vermelho e azul",
                "Doppler colorido nas artérias e nas veias; com pressão, a veia colaba e a artéria segue pulsando."),
    "agulha": ("Infiltração da bolsa subacromial guiada por ultrassom: a agulha no plano do feixe, com a ponta dentro da bolsa",
               "Procedimentos guiados: a agulha no plano do feixe até a bolsa subacromial, e a tela confere a ponta."),
    "manobra": ("Ultrassom dinâmico da gaveta anterior do tornozelo: o controle da manobra e o ligamento talofibular anterior entre a fíbula e o tálus",
                "Manobras dinâmicas: a gaveta anterior do tornozelo com um controle deslizante, sobre o talofibular anterior."),
}


def numeros() -> dict[str, int]:
    """Os totais de src/ultrassom/numeros.ts (conferidos pelo teste contra as regiões)."""
    texto = (RAIZ / "src" / "ultrassom" / "numeros.ts").read_text(encoding="utf-8")
    return {k: int(v) for k, v in re.findall(r"(\w+): (\d+)", texto.split("NUMEROS_ULTRASSOM", 1)[1])}


def _tamanho(nome: str) -> tuple[int, int]:
    try:
        from PIL import Image
        with Image.open(DIR_PUBLICO / HUB / f"{nome}.webp") as im:
            return im.size
    except Exception:  # sem Pillow ou sem a imagem: o CSS fixa a proporção
        return 760, 658


def _existe(nome: str) -> bool:
    return (DIR_PUBLICO / HUB / f"{nome}.webp").exists()


def _galeria(chaves: list[str], titulo: str, texto: str) -> str:
    figuras = []
    for c in chaves:
        if not _existe(c):
            continue
        alt, legenda = IMAGENS[c]
        w, h = _tamanho(c)
        figuras.append(f'<figure><a href="../{HUB}{c}.webp"><img src="../{HUB}{c}.webp" width="{w}" height="{h}" '
                       f'alt="{esc(alt)}" loading="lazy" decoding="async"></a><figcaption>{esc(legenda)}</figcaption></figure>')
    if not figuras:
        return ""
    return (f'<section class="atl-galeria-sec"><h2>{esc(titulo)}</h2><p>{texto}</p><div class="atl-galeria">{"".join(figuras)}</div></section>'
            + SCRIPT_GALERIA)


def _ld_imagens(chaves: list[str]) -> list[dict]:
    return [{"@context": "https://schema.org", "@type": "ImageObject", "contentUrl": f"{SITE}{HUB}{c}.webp",
             "name": IMAGENS[c][0], "caption": IMAGENS[c][1], "creditText": "Orto Questões",
             "license": f"{SITE}licenca-de-imagens/", "acquireLicensePage": f"{SITE}licenca-de-imagens/"}
            for c in chaves if _existe(c)]


def _regioes() -> str:
    itens = []
    for rid, nome, texto in REGIOES:
        img = (f'<img src="../{HUB}regiao-{rid}.webp" width="480" height="360" alt="{esc(f"Ultrassom de {nome.lower()} no simulador: {texto}")}" '
               f'loading="lazy" decoding="async">') if _existe(f"regiao-{rid}") else ""
        itens.append(f'<li><a href="../#/ultrassom/{rid}">{img}</a><div><h3>{esc(nome)}</h3><p>{esc(texto)}</p></div></li>')
    return "".join(itens)


def pagina_ultrassom(d: dict) -> tuple[str, dict]:
    n = numeros()
    titulo = "Simulador de ultrassom online: ultrassom musculoesquelético em 3D | Orto Questões"
    descricao = (f"Simulador de ultrassom no navegador: deslize o transdutor no corpo em 3D e veja o corte ao vivo, com a anatomia do mesmo plano. "
                 f"{n['regioes']} regiões e {n['cortes']} cortes do ombro ao pé, quadril do bebê, e-FAST e obstetrícia, com patologias, Doppler e "
                 f"procedimentos guiados por agulha.")
    faq = [
        ("O que é o simulador de ultrassom do Orto Questões?",
         "É um ultrassom virtual no navegador. Você move o transdutor sobre um corpo em 3D e a imagem do aparelho é calculada na hora, a partir da "
         "anatomia do Atlas 3D, por um motor físico de ultrassom. Ao lado, a ilustração anatômica do mesmo plano mostra o nome de cada estrutura."),
        ("Quais regiões dá para treinar?",
         f"São {n['regioes']} regiões e {n['cortes']} cortes clássicos: ombro, cotovelo, punho, mão, quadril, coxa, joelho, panturrilha, tornozelo, "
         "pé, quadril do bebê (Graf), pescoço, abdome, pelve, e-FAST e obstetrícia."),
        ("Serve para aprender ultrassom musculoesquelético?",
         "Serve para estudar a sonoanatomia e o raciocínio do exame: onde encostar o transdutor, como girar e inclinar até achar o corte, o que é "
         "normal, o que muda na doença e por que o tendão escurece quando o feixe não está perpendicular (anisotropia)."),
        ("Tem patologias, Doppler e procedimentos?",
         f"Tem {n['patologias']} patologias (como ruptura do supraespinal, tendinite calcárea, cisto de Baker, derrame do joelho e do quadril e ruptura do "
         f"tendão calcâneo), Doppler colorido nas artérias e nas veias, {n['procedimentos']} procedimentos guiados por agulha (infiltrações, "
         f"punções e bloqueios) e {n['manobras']} manobras dinâmicas."),
        ("A imagem é de um paciente de verdade?",
         "Não. É uma imagem simulada a partir de malhas anatômicas abertas (BodyParts3D e Z-Anatomy). Por isso ela responde a cada movimento do "
         "transdutor, o que um vídeo gravado não faz. Os valores normais aparecem só com a fonte citada."),
        ("Precisa instalar? Funciona no celular?",
         "Não precisa instalar nada: abre no navegador, no computador e no celular. No celular, o monitor fica em cima e os controles embaixo; "
         "arrastar a imagem desliza o transdutor."),
        ("Substitui o treino com o aparelho?",
         "Não. É um simulador para estudar e treinar o raciocínio antes e depois da prática. O exame de verdade se aprende com o aparelho e com "
         "supervisão."),
        ("Quem pode usar?",
         "O simulador é dos assinantes do Orto Questões, junto com o Atlas 3D completo e o banco de questões comentadas de ortopedia."),
    ]
    galeria = ["tela", "transdutor", "monitor-ultrassom", "monitor-juntos", "monitor-ilustracao", "patologia", "doppler", "agulha", "manobra"]
    sobre = ["Ultrassonografia", "Ultrassom musculoesquelético", "Sonoanatomia", "Ultrassom point-of-care", "e-FAST",
             "Displasia do desenvolvimento do quadril", "Anestesia regional guiada por ultrassom", "Ortopedia"]
    ld = ld_pagina(PASTA, titulo, descricao, "Simulador de ultrassom", d["data"], sobre)
    ld += [ld_recurso(PASTA, "Simulador de ultrassom do Orto Questões", descricao, "Simulador interativo",
                      ["Sonoanatomia", "Ultrassom musculoesquelético", "Doppler", "Procedimentos guiados por ultrassom", "e-FAST", "Método de Graf"]),
           ld_faq(faq)]
    ld += _ld_imagens(galeria)
    corpo = [cabeca(PASTA, titulo, descricao, ld, ESTILO_ATLAS + ESTILO_GALERIA + ESTILO_US)]
    corpo.append(heroi(
        "Simulador de ultrassom · novo",
        "Simulador de ultrassom <em>online, em 3D</em>",
        "Deslize o transdutor sobre o corpo em 3D e veja o corte ao vivo, com a anatomia do mesmo plano ao lado. Do ombro ao pé, o quadril do "
        "bebê, o e-FAST e a obstetrícia, no navegador.",
        "Simulador de ultrassom",
        [("Conhecer o simulador", APP, "principal"), ("Abrir o Atlas 3D", "../#/atlas", "claro")],
        ["No navegador", "Computador e celular", "Anatomia do Atlas 3D"],
    ))
    vitrine = ""
    if _existe("tela"):
        vitrine = f"""<section class="atl-vitrine us-vitrine"><div><h2>Deslize o transdutor. Veja o corte.</h2>
<p>O corpo é o do Atlas 3D, com ossos, músculos, tendões, nervos, vasos e órgãos. O feixe atravessa cada tecido com a sua impedância e a sua
atenuação, e a imagem muda a cada movimento da sua mão.</p>
<ul class="us-numeros"><li><b>{n['regioes']}</b>regiões</li><li><b>{n['cortes']}</b>cortes clássicos</li><li><b>{n['patologias']}</b>patologias</li>
<li><b>{n['procedimentos']}</b>procedimentos</li><li><b>{n['manobras']}</b>manobras</li></ul>
<div class="acoes"><a class="botao principal" href="{APP}">Conhecer o simulador</a></div></div>
<figure><img src="../{HUB}tela-960.webp" width="960" height="593" alt="{esc(IMAGENS['tela'][0])}" decoding="async">
<figcaption>Captura real do simulador, no corte do supraespinal em eixo longo.</figcaption></figure></section>"""
    corpo.append(f"""<section><h2>Um ultrassom virtual para estudar sonoanatomia</h2>
<p>O <strong>simulador de ultrassom</strong> do Orto Questões junta duas coisas: o corpo humano em 3D e um motor físico de ultrassom. Você encosta
o transdutor, desliza, gira, inclina e balança, e o monitor mostra a imagem que aquele plano daria no aparelho, com sombra acústica atrás do osso,
reforço atrás do líquido e o tendão que escurece fora do ângulo. Um toque troca para a <strong>ilustração anatômica</strong> do mesmo corte, com o
nome de cada estrutura. Todas as imagens desta página são capturas reais do simulador.</p></section>""")
    corpo.append(vitrine)
    corpo.append(_galeria(["transdutor", "monitor-ultrassom", "monitor-juntos", "monitor-ilustracao"], "Como funciona",
        "Três passos na mesma tela: <strong>encoste o transdutor</strong> (ou escolha um corte clássico e ele vai sozinho), <strong>leia a imagem "
        "ao vivo</strong> e <strong>confira na anatomia</strong>, nos modos Ilustração, Contorno ou Juntos."))
    corpo.append(f"""<section><h2>As regiões do simulador</h2><p>{n['regioes']} regiões e {n['cortes']} cortes clássicos, cada um com a explicação
do que procurar. O <strong>ultrassom musculoesquelético</strong> vem primeiro, do ombro ao pé; depois o quadril do bebê pelo método de Graf, o
pescoço, o abdome, a pelve, o e-FAST do trauma e a obstetrícia.</p><ul class="us-regioes">{_regioes()}</ul></section>""")
    corpo.append(_galeria(["patologia", "doppler", "agulha", "manobra"], "Muito além de achar o tendão",
        f"<strong>{n['patologias']} patologias</strong> para comparar com o normal, <strong>Doppler colorido</strong>, <strong>{n['procedimentos']} "
        f"procedimentos guiados por ultrassom</strong> (infiltração subacromial, do túnel do carpo, de De Quervain e da fáscia plantar, punções do "
        f"quadril e do joelho e bloqueios interescalênico, femoral e isquiático no poplíteo) e <strong>{n['manobras']} manobras dinâmicas</strong>. "
        "Há ainda o desafio de encontrar o corte, com nota, o quiz de estruturas, a régua e os valores normais com o autor, a revista e o ano."))
    corpo.append("""<section><h2>Para quem é</h2><div class="atl-publicos">
<div><h3>Ortopedistas e residentes</h3><p>A sonoanatomia do ombro, do joelho, do tornozelo e do punho, as lesões que mais aparecem e as infiltrações guiadas.</p></div>
<div><h3>Anestesia e bloqueios</h3><p>O plexo braquial interescalênico, o nervo femoral e o isquiático no poplíteo, com a agulha no plano do feixe.</p></div>
<div><h3>Emergência e medicina</h3><p>O e-FAST com e sem líquido livre, o abdome, a pelve e o pescoço, para quem está começando no ultrassom point-of-care.</p></div>
<div><h3>Pediatria e obstetrícia</h3><p>O quadril do bebê pelo método de Graf e o feto de 14 a 34 semanas: cabeça, coração, abdome, fêmur e placenta.</p></div>
</div></section>""")
    corpo.append(faq_html(faq))
    corpo.append(chamada("Conheça o simulador de ultrassom", "Crie a conta grátis para começar pelas questões e pelo Atlas 3D; o simulador vem com a assinatura."))
    corpo.append(f"""<section><h2>Continue por aqui</h2><ul class="relacionados">
<li><a href="{APP}"><b>Ultrassom no aplicativo</b><span>Todas as regiões, explicadas, com o botão para abrir.</span></a></li>
<li><a href="../atlas-3d-online/"><b>Atlas 3D online</b><span>O corpo humano completo em 3D, a mesma anatomia do simulador.</span></a></li>
<li><a href="../banco-de-questoes-ortopedia/"><b>Banco de questões</b><span>Provas de ortopedia comentadas, por assunto.</span></a></li>
<li><a href="../resumos/"><b>Resumos de capítulos</b><span>Os temas que mais caem, com as classificações.</span></a></li></ul></section>""")
    corpo.append(rodape())
    html = "\n".join(corpo)
    if (DIR_PUBLICO / HUB / "previa.jpg").exists():
        html = html.replace(f'<meta property="og:image" content="{SITE}previa-orto-questoes-coluna.jpg">', f'<meta property="og:image" content="{SITE}{HUB}previa.jpg">')
        html = html.replace('<meta property="og:image:alt" content="Orto Questões: questões de ortopedia comentadas para TEOT, TARO e R4">',
                            f'<meta property="og:image:alt" content="{esc(IMAGENS["tela"][0])}">')
    return html, {"pasta": PASTA, "titulo": titulo, "descricao": descricao, "faq": faq}


GERADORES_ULTRASSOM = [pagina_ultrassom]
