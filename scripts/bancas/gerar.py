"""Gera as provas de outras bancas com enunciado, alternativas e figura.
Uso, na raiz do repositório: python scripts/bancas/gerar.py ../conteudo-ped/provas ../Biblioteca/provas
Lê as questões já extraídas e os cadernos originais (fora do repositório). Precisa do PyMuPDF."""
import json, re, subprocess, sys, unicodedata, collections
from pathlib import Path
import pymupdf as fitz

ORIGEM, CADERNOS, SAIDA = Path(sys.argv[1]), Path(sys.argv[2]), Path("public/provas")
NOVAS = [
    {"id": "fuvest-especialidades-pediatricas-2025", "nome": "Fuvest · Especialidades pediátricas 2025", "ano": 2025},
    {"id": "sbp-ten-2017", "nome": "SBP · Neonatologia 2017", "ano": 2017},
]
# A banca retirou a imagem destas questões; sem ela não há como responder.
SEM_IMAGEM = {("fuvest-especialidades-pediatricas-2025", n) for n in (5, 21, 49)}
# Conferidas no olho, página a página: (página, [retângulos], letras das alternativas). None tira o que não é figura.
FUV, U20, U21, N21 = "fuvest-especialidades-pediatricas-2025", "ufg-2020-pneumologia-pediatrica", "ufg-2021-pre-requisito-pediatria", "ufg-2021-pre-requisito-pediatria-nefrologia"
CURVA, TABELA = (5, [(38, 169, 549, 530)], ""), (12, [(143, 106, 450, 533)], "")
CARTEIRA = (9, [(45, 298, 548, 528)], "")
FIXAS = {
    (FUV, 51): (12, [(340, 231, 510, 380), (340, 383, 510, 514), (340, 518, 510, 637), (340, 640, 510, 786)], "ABCD"),
    (FUV, 52): (13, [(34, 243, 283, 449), (74, 510, 243, 672)], ""),
    (FUV, 53): (13, [(320, 107, 552, 310)], ""),
    (FUV, 69): (17, [(34, 435, 286, 611)], ""),
    (FUV, 70): (17, [(312, 180, 569, 375)], ""),
    (FUV, 89): (23, [(62, 462, 204, 605), (62, 611, 204, 765), (340, 43, 482, 203), (340, 209, 482, 358)], "ABCD"),
    (FUV, 90): None,
    (U20, 29): None, (U20, 30): (8, [(308, 482, 432, 646), (438, 482, 563, 648)], ""),
    (U21, 15): None, (U21, 16): CURVA, (U21, 17): CURVA,
    (N21, 48): None, (N21, 49): TABELA, (N21, 50): TABELA,
    ("ufg-2022-neonatologia", 29): CARTEIRA, ("ufg-2022-neonatologia", 30): CARTEIRA,
    ("sbp-ten-2017", 70): None, ("sbp-ten-2018", 70): None,
}
# Trechos que a extração perdeu ou colou, refeitos do caderno.
TROCAS = {
    ("ses-pe-2026-grupo-22-neurologia-pediatrica", 45): ("atende os seguintes casos:", """atende os seguintes casos:

Caso 1. Menina, 5 anos, foi levada à consulta de rotina pelos pais. Relatam que estão passando por um divórcio e a filha está com dificuldades de se adaptar à nova rotina. Questionam o que podem fazer para ajudar nesse processo, pois percebem que a criança está mais quieta e triste.

Caso 2. Menino de 8 anos chega à consulta acompanhado por avó. Cuidadora traz como queixa que neto está mais agressivo, desde que o pai foi preso. Atualmente está morando com os avós, e a mãe o visita durante a semana dependendo dos horários de trabalho.

Caso 3. Criança do sexo masculino, 3 anos, iniciou há 1 mês a vida escolar. Genitora refere que, nos primeiros dias de adaptação, chorou pedindo para voltar para casa. Hoje, no entanto, já conta quais brincadeiras fizeram na escola e fala dos amigos que fez. A mãe está preocupada, pois ainda precisou buscá-lo mais cedo um dia na última semana devido aos pedidos da criança.

Ao fim do expediente, você reflete sobre os efeitos dos fatores estressantes no desenvolvimento infantil e classifica, respectivamente, os pacientes acima em relação aos tipos de estresse da seguinte forma:"""),
}
RODAPE = re.compile(r"\s*GRUPO \d+ [-–/] [A-ZÀ-Ú0-9 ]+[-–]?\s*$")
TABELA_VAZIA = re.compile(r" Idade Ao nascer Meses Anos 2 3 4.*?Palivizumabe")
TEMAS = json.loads(Path("scripts/bancas/temas.json").read_text(encoding="utf-8"))

CITA = re.compile(r"\b(figuras?|imagem|imagens|gráficos?|curvas?|tabelas?|quadro abaixo|quadro a seguir|traçado|fotografia|foto|heredograma)\b|radiografias?[^.]{0,40}(a seguir|abaixo)|(a seguir|abaixo)[^.]{0,20}radiografia|observe", re.I)
ler = lambda p: json.loads(p.read_text(encoding="utf-8"))
def norma(s): return re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFD", s.lower()))
palavra = re.compile(r"[a-zà-úâêôãõç]+", re.I)

catalogo, temas = ler(SAIDA / "catalogo.json"), ler(SAIDA / "temas.json")
externas = [p for p in catalogo if p["tipo"] == "externa"] + [p for p in NOVAS if p["id"] not in {c["id"] for c in catalogo}]
brutas = {p["id"]: ler(ORIGEM / (p["id"] + ".json")) for p in externas}
vocab = collections.Counter()
for arq in SAIDA.glob("tep-*.json"): vocab.update(w.lower() for w in palavra.findall(arq.read_text(encoding="utf-8")))
for lista in brutas.values():
    for q in lista: vocab.update(w.lower() for w in palavra.findall(q["enunciado"] + " " + " ".join(q["alternativas"].values())))

def limpo(s):
    def une(m):
        a, b = m.group(1), m.group(2)
        return a + b if vocab[(a + b).lower()] and (vocab[a.lower()] < vocab[(a + b).lower()]) else m.group(0)
    s = re.sub(r"([a-zà-úâêôãõç]+) ?- ([a-zà-úâêôãõç]+)", une, s, flags=re.I)
    return re.sub(r"[ \t]+", " ", s).strip()

def figuras(pid, lista):
    """Retângulo das imagens entre o começo de cada questão e o da seguinte, coluna a coluna."""
    doc = fitz.open(CADERNOS / pid / "original.pdf")
    caixas, vistas = collections.defaultdict(list), collections.Counter()
    for i, pag in enumerate(doc):
        for info in pag.get_image_info():
            r = fitz.Rect(info["bbox"]) & pag.rect
            if r.width < 45 or r.height < 35 or r.width * r.height > .8 * pag.rect.get_area(): continue
            caixas[i].append(r); vistas[tuple(round(v / 4) for v in r)] += 1
    marcos = []  # (página, coluna, y, número)
    for q in lista:
        i = q["pagina"] - 1; pag = doc[i]; achado = None
        for tam in (60, 40, 25, 15):
            rs = pag.search_for(re.sub(r"\s+", " ", q["enunciado"])[:tam], quads=False)
            if rs: achado = rs; break
        if not achado: continue
        meio = pag.rect.width / 2
        repetido = [r for r in achado]
        r = repetido[0]
        # o mesmo caso serve a mais de uma questão: use o número da questão, se ele aparecer
        for alvo in (f"QUESTÃO {q['numero']:02d}", f"QUESTÃO {q['numero']}", f"Questão {q['numero']}"):
            n = pag.search_for(alvo)
            if n: r = n[0]; break
        marcos.append((i, 0 if r.x0 < meio - 20 else 1, r.y0, q["numero"]))
    duas = sum(m[1] for m in marcos) > len(marcos) * .15
    marcos = sorted((p, c if duas else 0, y, n) for p, c, y, n in marcos)
    dono = collections.defaultdict(lambda: collections.defaultdict(list))
    for i, rs in caixas.items():
        for r in rs:
            if vistas[tuple(round(v / 4) for v in r)] > 2: continue
            c = 1 if duas and r.x0 > doc[i].rect.width / 2 - 20 else 0
            antes = [m for m in marcos if (m[0], m[1], m[2]) <= (i, c, r.y0 + 3)]
            if antes: dono[antes[-1][3]][i].append(r)
    return doc, dono

def recorta(doc, porPagina, destino):
    i, rs = max(porPagina.items(), key=lambda t: len(t[1]))
    r = fitz.Rect(rs[0])
    for o in rs[1:]: r |= o
    r = (r + (-4, -1, 4, 4)) & doc[i].rect
    escala = min(3, 1000 / r.width)
    doc[i].get_pixmap(matrix=fitz.Matrix(escala, escala), clip=r, colorspace=fitz.csRGB).save(destino)

def monta(doc, pagina, caixas, letras, destino):
    """Junta recortes separados numa figura só; com letras, escreve A, B, C, D ao lado de cada um."""
    rs = [fitz.Rect(c) for c in caixas]
    lado = len(rs) > 1 and not letras and abs(rs[0].y0 - rs[1].y0) < 5
    if letras: cel = [(j % 2, j // 2) for j in range(len(rs))]
    else: cel = [(j, 0) if lado else (0, j) for j in range(len(rs))]
    L, A, topo = max(r.width for r in rs) + 8, max(r.height for r in rs) + 8, 18 if letras else 0
    folha = fitz.open(); pag = folha.new_page(width=L * (max(c for c, _ in cel) + 1), height=(A + topo) * (max(l for _, l in cel) + 1))
    for j, (r, (c, l)) in enumerate(zip(rs, cel)):
        x, y = c * L + (L - r.width) / 2, l * (A + topo) + topo + (A - r.height) / 2
        if letras: pag.insert_text((c * L + 6, l * (A + topo) + 14), letras[j], fontsize=14, fontname="hebo")
        pag.insert_image(fitz.Rect(x, y, x + r.width, y + r.height), pixmap=doc[pagina - 1].get_pixmap(dpi=216, clip=r))
    z = min(3, 1000 / pag.rect.width); pag.get_pixmap(matrix=fitz.Matrix(z, z)).save(destino)

vistos, fora, semFigura, total = {}, collections.Counter(), [], 0
def publicadas(pid):
    r = subprocess.run(["git", "show", f"origin/main:public/provas/{pid}.json"], capture_output=True)
    return {q["numero"] for q in json.loads(r.stdout)} if r.returncode == 0 else set()
antigas = {p["id"]: publicadas(p["id"]) for p in externas}
chave = lambda q: norma(q["enunciado"] + "".join(q["alternativas"][k] for k in sorted(q["alternativas"])))
for p in externas:
    for velha in (SAIDA / "figuras").glob(p["id"] + "-*.png"): velha.unlink()
for p in externas:  # quem já está no site fica onde está, para não perder o histórico do aluno
    for q in brutas[p["id"]]:
        if q["numero"] in antigas[p["id"]]: vistos.setdefault(chave(q), (p["id"], q["numero"]))
for p in externas:
    pid, lista, sai = p["id"], brutas[p["id"]], []
    doc, dono = figuras(pid, lista)
    ultimo = {}
    for q in lista:
        n, k = q["numero"], chave(q)
        if q["anulada"] or not q["gabarito"]: fora["anulada"] += 1; continue
        if (pid, n) in SEM_IMAGEM: fora["imagem retirada pela banca"] += 1; continue
        distinta = any("Não unir" in x for x in q["pendencias"])
        if not distinta and n not in antigas[pid] and vistos.setdefault(k, (pid, n)) != (pid, n): fora["repetida em outro caderno"] += 1; continue
        letras = sorted(q["alternativas"])
        assert letras == list("ABCDEF"[:len(letras)]) and q["gabarito"] in letras, (pid, n)
        alts = [limpo(RODAPE.sub("", q["alternativas"][l])) or "Imagem " + l for l in letras]
        item = {"numero": n, "enunciado": limpo(q["enunciado"]), "alternativas": alts, "gabarito": q["gabarito"], "pagina": q["pagina"]}
        if (pid, n) in TROCAS:
            assert TROCAS[pid, n][0] in item["enunciado"]; item["enunciado"] = item["enunciado"].replace(*TROCAS[pid, n])
        item["enunciado"] = TABELA_VAZIA.sub("", item["enunciado"])
        contexto = norma(q["enunciado"])[:90]
        if (pid, n) in FIXAS:
            if FIXAS[pid, n]:
                nome = f"{pid}-{n:03d}.png"; monta(doc, *FIXAS[pid, n], SAIDA / "figuras" / nome); item["imagem"] = "figuras/" + nome
            ultimo = {}
        elif n in dono:
            nome = f"{pid}-{n:03d}.png"; recorta(doc, dono[n], SAIDA / "figuras" / nome); item["imagem"] = "figuras/" + nome; ultimo = {"c": contexto, "f": item["imagem"]}
        elif ultimo.get("c") == contexto: item["imagem"] = ultimo["f"]
        elif CITA.search(q["enunciado"]): semFigura.append(f"{pid}:{n} p{q['pagina']} {CITA.search(q['enunciado']).group(0)} | {item['enunciado'][-110:]}")
        sai.append(item)
        tema, sub = TEMAS.get(f"{pid}:{n}", ("Sem classificação", "Sem subtema"))
        temas[f"{pid}:{n}"] = {"area": "Pediatria", "tema": tema, "subtema": sub}
    faltou = antigas[pid] - {q["numero"] for q in sai}
    if faltou: print("ATENÇÃO, saiu do site:", pid, sorted(faltou))
    (SAIDA / (pid + ".json")).write_text(json.dumps(sai, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="")
    reg = next((c for c in catalogo if c["id"] == pid), None)
    if not reg: reg = {**p, "tipo": "externa", "total": 0, "corrigidas": 0, "fonte": lista[0]["fonte"]}; catalogo.append(reg)
    reg["total"] = reg["corrigidas"] = len(sai); total += len(sai)
    print(pid, len(sai), "figuras", sum("imagem" in q for q in sai))
for nome, dado in (("catalogo", catalogo), ("temas", temas)):
    (SAIDA / (nome + ".json")).write_text(json.dumps(dado, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="")
print("total", total, dict(fora)); print("citam figura e ficaram sem:", len(semFigura)); print("\n".join(semFigura))

# Paleta de 256 cores e largura de até 800: a figura continua legível e pesa bem menos no celular.
from concurrent.futures import ThreadPoolExecutor
def reduz(p):
    t = p.with_suffix(".tmp.png")
    r = subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(p), "-vf", "scale='min(800,iw)':-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=sierra2_4a", str(t)])
    if r.returncode == 0 and t.stat().st_size < p.stat().st_size: t.replace(p)
    else: t.unlink(missing_ok=True)
with ThreadPoolExecutor(4) as fila: list(fila.map(reduz, [f for p in externas for f in (SAIDA / "figuras").glob(p["id"] + "-*.png")]))
