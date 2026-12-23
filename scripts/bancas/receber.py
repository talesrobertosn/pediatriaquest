"""Recebe um lote de provas transcritas: confere, copia para a origem e registra o nome.
Uso: python scripts/bancas/receber.py <pastas com os json...> ../conteudo-ped/provas ../Biblioteca/provas"""
import json, re, shutil, subprocess, sys
from pathlib import Path
*lotes, origem, cadernos = map(Path, sys.argv[1:])
reg = Path("scripts/bancas/novas.json"); novas = json.loads(reg.read_text(encoding="utf-8")); tem = {n["id"] for n in novas}
noar = {p["id"] for p in json.loads(subprocess.run(["git", "show", "origin/main:public/provas/catalogo.json"], capture_output=True).stdout)}
NOMES = json.loads(Path("scripts/bancas/nomes.json").read_text(encoding="utf-8"))
prontos = []
# Escaneada, precisa de tratamento à parte; e a mesma prova que chegou com outro nome.
CASAS = [("Secretaria de Saúde de Pernambuco", "SES-PE"), ("Hospital de Clínicas de Porto Alegre", "HCPA"), ("Grupo Hospitalar Conceição", "GHC"), ("UFCSPA / Santa Casa de Porto Alegre", "UFCSPA"), ("Hospital Universitário da Universidade Federal do Maranhão", "UFMA"), ("Universidade Federal de Santa Maria", "UFSM"), ("Universidade Federal do Estado do Rio de Janeiro", "Unirio"), ("Hospital Universitário Oswaldo Cruz — UPE", "HUOC/UPE"), ("CISAM — Universidade de Pernambuco", "CISAM/UPE"), ("Universidade de Pernambuco", "UPE"), ("Santa Luzia dOeste", "Santa Luzia d'Oeste")]
FORA = {"fuvest-2024-acesso-direto", "fuvest-2024-especialidades-pediatricas", "verbena-2024-inhumas-medico-pediatra", "fgv-2022-manaus-pediatra", "fgv-2023-sjc-pediatra", "fgv-2024-caraguatatuba-pediatra"}
for arq in sorted(a for l in lotes for a in l.glob("*.json")):
    pid = arq.stem
    if pid in noar or pid in FORA: continue
    try: qs = json.loads(arq.read_text(encoding="utf-8"))
    except ValueError: print("ainda sendo escrita:", pid); continue
    if any(not q["pagina"] for q in qs): print("sem página, descartadas:", pid, [q["numero"] for q in qs if not q["pagina"]]); qs = [q for q in qs if q["pagina"]]
    for q in qs:  # item de Certo ou Errado: C e E do gabarito viram as duas alternativas do site
        if not q["alternativas"]: q["alternativas"] = {"A": None, "B": None}  # sem alternativas no arquivo: fica de fora como incompleta
        if set(q["alternativas"] or {}) == {"C", "E"}: q["alternativas"] = {"A": "Certo", "B": "Errado"}; q["gabarito"] = {"C": "A", "E": "B"}.get(q["gabarito"])
    erros = []
    if not (cadernos / pid / "original.pdf").exists(): erros.append("sem caderno")
    if len({q["numero"] for q in qs}) != len(qs): erros.append("número repetido")
    dom = {}
    for q in qs: dom[q.get("gabarito")] = dom.get(q.get("gabarito"), 0) + 1
    if len(qs) >= 20 and max(dom.values()) > (.8 if set(dom) <= {"A", "B", None} else .55) * len(qs): erros.append("gabarito concentrado numa letra")
    if erros: print("RECUSADA", pid, erros, dom); continue
    q = qs[0]; ano = int(q["ano"])
    prova = re.sub(r"\s+", " ", str(q.get("prova") or "Pediatria")).replace(str(ano), "").strip(" ,·-")
    segunda = bool(re.search(r"-II\b", prova)); prova = re.sub(r"-II\b", "", prova)
    prova = re.sub(r"^(Grupo \d+) (.+)", lambda m: m[1] + ", " + m[2].capitalize(), prova) + (", 2ª edição" if segunda else "")
    prova = re.sub(r"\s*\((?:MED|N[íi]vel[^)]*)\)", "", prova); prova = re.sub(r"^ES-", "", prova); prova = re.sub(r"^(?:Aluno Oficial.*?|Oficial Médico|Médico)\s+[-–]\s+(?=.)", "", prova, flags=re.I); prova = re.sub(r"^.*Oficiais Médicos - ", "", prova); prova = prova.replace("Médico RQE ", "")
    if not prova.startswith("Grupo"): prova = prova.capitalize()
    nome = f"{q['instituicao']} · {prova} {ano}"
    if (m := re.match(r"revalida-(\d{4})(?:-(\d))?", pid)): nome = f"Revalida · Pediatria {m[1]}" + (f"/{m[2]}" if m[2] else "")
    if "acesso-direto" in pid and pid.startswith("ses-pe"): nome = f"SES-PE · Acesso direto, pediatria {ano}"
    if pid.startswith("enamed"): nome = "Enamed · Pediatria" + (", reaplicação" if "reaplicacao" in pid else "") + f" {ano}"
    if pid.endswith("acesso-direto") and pid.startswith(("ses-go", "ufg", "santa-casa", "ufpr", "ufsc", "fuvest")): nome = f"{q['instituicao']} · Acesso direto, pediatria {ano}"
    if re.fullmatch(r"ufrn-\d{4}-acesso-direto", pid): nome = f"UFRN · Acesso direto, pediatria {ano}"
    if pid.startswith("fuvest"): nome = re.sub(r"^.*? · ", "Fuvest · ", nome)
    if re.fullmatch(r"comperve-\d{4}-pediatria", pid): nome = f"UFRN · Pré-requisito em Pediatria {ano}"
    if re.fullmatch(r"ufpr-\d{4}-pediatria(-remanescente)?", pid): nome = "UFPR · Pré-requisito em Pediatria" + (", vagas remanescentes" if "rem" in pid else "") + f" {ano}"
    if pid.startswith("enare"): nome = f"Enare · Pediatria {ano}"
    nome = re.sub(r"· (?:S\d+ )?médico (?=pediatra|neo|neuro|cirurg|intensiv|plant|ambul)", "· ", nome, flags=re.I); nome = re.sub(r"(?<=· )\w", lambda m: m[0].upper(), nome).replace(" - pediatra", " pediatra")
    nome = re.sub(r"^Osasco ·", "Prefeitura de Osasco ·", nome)
    for longo, curto in CASAS: nome = re.sub("^" + longo + " · ", curto + " · ", nome)
    if pid.startswith("ibade") and not nome.startswith(("Prefeitura", "IABAS")): nome = "Prefeitura de " + nome
    if pid.startswith("upenet-2013-saude"): nome = nome.replace("SES-PE · ", "SES-PE · Concurso, ")
    if re.search(r"· Residência médica – ", nome):
        nome = nome.replace("Residência médica – acesso direto", "Acesso direto, pediatria").replace("Residência médica – pré-requisito em pediatria", "Pré-requisito em Pediatria").replace("Residência médica – ", "Residência, ")
        nome = re.sub(r"(?<=Residência, )\w", lambda m: m[0].upper(), nome)
        if "suplementar" in pid: nome = re.sub(r" (\d{4})$", r", prova suplementar \1", nome)
    nome = nome.replace("Pré-requisito, pediatria", "Pré-requisito em Pediatria"); nome = re.sub(r"(?<=Pré-requisito, )\w", lambda m: m[0].upper(), nome)
    if pid.startswith("ufsm") and pid.endswith("acesso-direto"): nome = f"UFSM · Acesso direto, pediatria {ano}"
    for sem, com in (("Medico", "Médico"), ("pediatrica", "pediátrica"), ("pediatrico", "pediátrico"), ("Cirurgiao", "Cirurgião"), ("clinico", "clínico")): nome = nome.replace(sem, com)
    nome = re.sub(r"· Médico (?:especialista )?(?=\w)", "· ", nome); nome = re.sub(r"(?<=· )\w", lambda m: m[0].upper(), nome)
    if "-ii-" in pid and "2ª edição" not in nome: nome = re.sub(r" (\d{4})$", r", 2ª edição \1", re.sub(r" ii (?=\d{4}$)", " ", nome))
    nome = NOMES.get(pid, nome)
    print(pid, "|", nome, "|", len(qs), "sem gabarito", dom.get(None, 0), "preliminar", sum(bool(x.get("gabarito_preliminar")) for x in qs))
    (origem / arq.name).write_text(json.dumps(qs, ensure_ascii=False, indent=1), encoding="utf-8"); prontos.append(pid)
    novas = [n for n in novas if n["id"] != pid]; novas.append({"id": pid, "nome": nome, "ano": ano})
reg.write_text("[\n" + ",\n".join(json.dumps(n, ensure_ascii=False) for n in novas) + "\n]\n", encoding="utf-8", newline="")
Path("../.fila/lote.txt").write_text(" ".join(prontos))
