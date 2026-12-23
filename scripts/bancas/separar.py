"""Caderno com várias especialidades (números que recomeçam) vira uma prova por especialidade.
Uso: python scripts/bancas/separar.py <pasta com os JSON> <pasta de saída> ../Biblioteca/provas"""
import collections, json, re, shutil, sys, unicodedata
from pathlib import Path

entrada, saida, cadernos = map(Path, sys.argv[1:4]); saida.mkdir(parents=True, exist_ok=True)
def slug(s): return re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()).strip("-")
for arq in sorted(entrada.glob("*.json")):
    qs = json.loads(arq.read_text(encoding="utf-8"))
    if len({q["numero"] for q in qs}) == len(qs): continue
    grupos = collections.defaultdict(list)
    for q in qs: grupos[q["prova"]].append(q)
    for prova, lista in grupos.items():
        esp = re.sub(r"^Resid[êe]ncia M[ée]dica\s*[–-]\s*", "", prova)
        pid = re.sub(r"-pre-requisito$", "", arq.stem) + "-pr-" + slug(esp)
        if len({q["numero"] for q in lista}) != len(lista): print("ainda repete:", pid); continue
        for q in lista: q["prova"] = "Pré-requisito, " + esp
        (saida / (pid + ".json")).write_text(json.dumps(lista, ensure_ascii=False, indent=1), encoding="utf-8")
        (cadernos / pid).mkdir(exist_ok=True)
        for pdf in ("original.pdf", "gabarito.pdf"):
            if (cadernos / arq.stem / pdf).exists() and not (cadernos / pid / pdf).exists(): shutil.copy(cadernos / arq.stem / pdf, cadernos / pid / pdf)
        print(pid, len(lista), "páginas", min(q["pagina"] for q in lista), "a", max(q["pagina"] for q in lista))
