#!/usr/bin/env python3
"""Consulta aos livros da Biblioteca local (~/PedQuestoes/Biblioteca/livros), que nunca entram no git.

  python3 scripts/livros/livros.py lista                      livros disponíveis e apelidos
  python3 scripts/livros/livros.py extrair                    gera o texto (uma vez por livro novo)
  python3 scripts/livros/livros.py sumario <livro> [filtro]   seções e capítulos, com a folha em que começam
  python3 scripts/livros/livros.py buscar <livro|todos> "<termos>" [--max N]
  python3 scripts/livros/livros.py ler <livro> <folha> [ate]  texto das folhas pedidas

"Folha" é a posição no arquivo. Nos livros sem número impresso, esse número é citado no site como página da edição
digital, sem escrever "folha" nem "PDF" (docs/REGRAS-CONTEUDO.md, regra da página).
A pasta pode ser trocada com PED_BIBLIOTECA.
"""
import os, re, subprocess, sys, unicodedata
from pathlib import Path

RAIZ = Path(os.environ.get("PED_BIBLIOTECA") or Path(__file__).resolve().parents[3] / "Biblioteca")
LIVROS, TEXTO = RAIZ / "livros", RAIZ / ".texto"
APELIDOS = {"sbp1": "vol 1 SBP", "sbp2": "vol 2 SBP", "usp": "Pronto-socorro", "soperj": "Soperj", "raras": "Rare Diseases"}
CABECA = re.compile(r"^\s*(SEÇÃO|SECAO|CAPÍTULO|CAPITULO|SECTION|CHAPTER)\s+([\dIVXL]+(?:\.\d+)?)\b\s*(.*)$", re.I)

# Páginas em que o texto extraído perdeu o hífen de um intervalo na quebra de linha (conferido em 22/12/2026).
GRUDADOS = {("raras", 1048): "3-5", ("sbp1", 1166): "1-5 years", ("sbp1", 1526): "1-2 anos", ("usp", 1584): "1-2x/dia",
            ("sbp2", 586): "2-3%", ("sbp2", 635): "2-4%"}

def plano(s): return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn").lower()

def arquivos():
    return sorted(p for p in LIVROS.glob("*.pdf"))

def achar(nome):
    alvo = plano(APELIDOS.get(nome, nome))
    for p in arquivos():
        if alvo in plano(unicodedata.normalize("NFC", p.stem)): return p
    sys.exit("Livro não encontrado: " + nome + ". Use: lista")

def folhas(pdf):
    txt = TEXTO / (pdf.stem + ".txt")
    if not txt.exists(): sys.exit("Falta extrair o texto: python3 scripts/livros/livros.py extrair")
    return txt.read_text(errors="ignore").split("\f")

def folhas_planas(pdf, pags):
    """Texto sem acento e em minúsculas, guardado em disco: refazer isso a cada busca levava vários segundos por livro."""
    txt, guardado = TEXTO / (pdf.stem + ".txt"), TEXTO / (pdf.stem + ".plano")
    if not guardado.exists() or guardado.stat().st_mtime < txt.stat().st_mtime:
        novo = guardado.with_suffix(f".{os.getpid()}.tmp")
        novo.write_text("\f".join(plano(p) for p in pags)); os.replace(novo, guardado)
    planas = guardado.read_text().split("\f")
    return planas if len(planas) == len(pags) else [plano(p) for p in pags]

def sumario(pags):
    """[(folha, 'SEÇÃO'|'CAPÍTULO', número, título)] a partir dos cabeçalhos no alto das folhas."""
    itens = []
    for i, p in enumerate(pags):
        linhas = [l.strip() for l in p.split("\n") if l.strip()][:4]
        if not linhas: continue
        m = CABECA.match(linhas[0])
        if not m or len(linhas[0]) > 70: continue
        tipo = "SEÇÃO" if plano(m.group(1))[:3] == "sec" else "CAPÍTULO"
        resto = [l for l in linhas[1:3] if l.upper() == l and len(l) > 3]
        titulo = re.sub(r"\s+COORDENADOR(A|ES|AS)?$", "", (m.group(3).strip() or " ".join(resto)).strip())
        if titulo: itens.append((i + 1, tipo, m.group(2), titulo))
    return itens

def onde(itens, folha):
    sec = cap = None
    for f, tipo, num, titulo in itens:
        if f > folha: break
        if tipo == "SEÇÃO": sec, cap = (num, titulo), None
        else: cap = (num, titulo)
    return " · ".join(x for x in [sec and f"seção {sec[0]} ({sec[1]})", cap and f"cap. {cap[0]} ({cap[1]})"] if x) or "início"

def main():
    a = sys.argv[1:]
    if not a or a[0] == "lista":
        for p in arquivos(): print(("ok " if (TEXTO / (p.stem + ".txt")).exists() else "-- ") + p.name)
        print("Apelidos:", ", ".join(f"{k} = {v}" for k, v in APELIDOS.items()))
    elif a[0] == "extrair":
        TEXTO.mkdir(exist_ok=True)
        for p in arquivos():
            txt = TEXTO / (p.stem + ".txt")
            if not txt.exists():
                subprocess.run(["pdftotext", "-layout", str(p), str(txt)], stderr=subprocess.DEVNULL, check=True)
                print("extraído:", p.name)
    elif a[0] == "sumario":
        filtro = plano(a[2]) if len(a) > 2 else ""
        for f, tipo, num, titulo in sumario(folhas(achar(a[1]))):
            if tipo == "SEÇÃO" or not filtro or filtro in plano(titulo): print(f"{f:5d}  {'' if tipo == 'SEÇÃO' else '   '}{tipo} {num}  {titulo}")
    elif a[0] == "buscar":
        maximo = int(a[a.index("--max") + 1]) if "--max" in a else 12
        termos = [plano(t) for t in a[2].split()]
        for pdf in (arquivos() if a[1] == "todos" else [achar(a[1])]):
            pags = folhas(pdf); itens = sumario(pags); achados = []
            for i, t in enumerate(folhas_planas(pdf, pags)):
                if all(x in t for x in termos): achados.append((sum(t.count(x) for x in termos), i + 1))
            print(f"== {pdf.stem}: {len(achados)} folhas")
            for n, f in sorted(achados, reverse=True)[:maximo]:
                t = " ".join(pags[f - 1].split()); k = plano(t).find(termos[0])
                print(f"  folha {f} ({n}x) {onde(itens, f)}\n     ...{t[max(0, k - 120):k + 220]}...")
    elif a[0] == "ler":
        pdf = achar(a[1]); pags = folhas(pdf); itens = sumario(pags)
        ini = int(a[2]); fim = int(a[3]) if len(a) > 3 else ini
        for f in range(ini, fim + 1):
            print(f"\n===== folha {f} · {onde(itens, f)} =====")
            for (livro, pagina), certo in GRUDADOS.items():
                if pagina == f and achar(livro) == pdf: print(f"ATENÇÃO: aqui o livro diz {certo}; o texto abaixo perdeu o hífen.")
            print(re.sub(r"[ \t]{3,}", "  ", re.sub(r"\n{3,}", "\n\n", pags[f - 1])))
    else: sys.exit(__doc__)

if __name__ == "__main__": main()
