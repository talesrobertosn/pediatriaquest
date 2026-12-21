"""Confere os manifestos das radiografias de REFERÊNCIA do Medir sozinho (docs/planejador/referencias/*.json).

Cada registro segue o formato "ortoquestoes.marcos" v1 (treino/marcos_formato.py, ramo claude/planejador-treino).
Confere: formato e versão, ids válidos (os do esquema, que são os do app), pontos dentro da imagem original, incerteza
por ponto, licença aberta preenchida (sem NC nem ND), autor e fonte, sha256 do original, imagem repetida (sha256 e,
no Commons, sha1) e paciente repetido quando a fonte diz o paciente. Com --imagens, confere também o sha256 das cópias
salvas fora do git (~/oq-ia/referencias/<ferramenta>/).

  python3 scripts/planejador/ia/validar_referencias.py [--imagens ~/oq-ia/referencias] [arquivos.json ...]
Sai com código 1 se houver erro.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[3]
PASTA = RAIZ / "docs/planejador/referencias"

# ids do app por ferramenta (src/planejador/v2/fraturas/Fratura.tsx; o teste vitest confere contra a configuração)
IDS = {
    "joelho-ap": ["quadril", "joelhoFemur", "joelhoTibia", "tornozelo"],
    "radio-distal@PA": ["eixoA", "eixoB", "estiloide", "cantoUlnar", "cabecaUlna"],
    "radio-distal@perfil": ["eixoLA", "eixoLB", "bordaVolar", "bordaDorsal", "corVol", "corDor", "gotaBase", "gotaPonta"],
    "tornozelo": ["plafondA", "plafondB", "domoA", "domoB", "cecA", "cecB", "tfA", "tfB", "tracoA", "tracoB", "tubAnt",
                  "fibLat", "fibMed", "malLat", "malMed", "procLat", "fibLatP", "tibMed"],
}
# marcos que devem existir em toda referência (sem eles a imagem não serve à ferramenta)
ESSENCIAIS = {
    "joelho-ap": ["joelhoFemur", "joelhoTibia", "tornozelo"],
    "radio-distal@PA": ["eixoA", "eixoB", "estiloide", "cantoUlnar"],
    "radio-distal@perfil": ["eixoLA", "eixoLB", "bordaVolar", "bordaDorsal"],
    "tornozelo": ["plafondA", "plafondB", "domoA", "domoB"],
}
LICENCA_OK = re.compile(r"^(CC0( 1\.0)?|CC BY(-SA)? [1-4]\.0( [a-z]{2})?|Public domain|Domínio público)$", re.I)
MIN_POR_FERRAMENTA = 30


def validar_registro(r: dict, ferr: str) -> list[str]:
    e = []
    if r.get("formato") != "ortoquestoes.marcos" or r.get("versao") != 1:
        e.append("formato/versão devem ser ortoquestoes.marcos v1")
    if r.get("ferramenta") != ferr:
        e.append(f"ferramenta {r.get('ferramenta')!r} diferente do manifesto")
    for k in ("regiao", "incidencia"):
        if not isinstance(r.get(k), str) or not r[k]:
            e.append(f"'{k}' ausente")
    img = r.get("imagem") or {}
    W, H = img.get("largura"), img.get("altura")
    if not (isinstance(W, int) and isinstance(H, int) and W > 0 and H > 0):
        e.append("largura/altura do original inválidas")
        W = H = None
    if not re.fullmatch(r"[0-9a-f]{64}", str(img.get("sha256"))):
        e.append("sha256 do original ausente")
    for k in ("arquivo", "fonte", "autor"):
        if not isinstance(img.get(k), str) or not img[k].strip():
            e.append(f"imagem.{k} ausente")
    lic = img.get("licenca") or ""
    if ferr == "joelho-ap":
        if not lic.strip():
            e.append("licença ou condição de uso ausente")
    elif not LICENCA_OK.match(lic.strip()) or re.search(r"\b(NC|ND)\b", lic):
        e.append(f"licença não aceita: {lic!r}")
    rec = img.get("recorte")
    if rec is not None and not (isinstance(rec, list) and len(rec) == 4 and W and 0 <= rec[0] < rec[2] <= W and 0 <= rec[1] < rec[3] <= H):
        e.append("recorte deve ser [x0, y0, x1, y1] dentro da imagem")
        rec = None
    mm = img.get("mmPorPx")
    if mm is not None and not (isinstance(mm, (int, float)) and 0 < mm < 2):
        e.append("mmPorPx deve ser null ou > 0")
    ids = IDS[ferr]
    vistos = set()
    for m in r.get("marcos") or []:
        i = m.get("id")
        if i not in ids:
            e.append(f"id inválido: {i!r}")
            continue
        if i in vistos:
            e.append(f"id repetido: {i}")
        vistos.add(i)
        c = m.get("confianca")
        if not isinstance(c, (int, float)) or not 0 <= c <= 1:
            e.append(f"{i}: confianca fora de 0..1")
        p = m.get("p")
        if p is None:
            continue
        if not (isinstance(p, dict) and isinstance(p.get("x"), (int, float)) and isinstance(p.get("y"), (int, float))):
            e.append(f"{i}: p deve ser {{x, y}} ou null")
        elif W and not (0 <= p["x"] <= W and 0 <= p["y"] <= H):
            e.append(f"{i}: ponto fora da imagem ({p['x']}, {p['y']})")
        elif rec and not (rec[0] <= p["x"] <= rec[2] and rec[1] <= p["y"] <= rec[3]):
            e.append(f"{i}: ponto fora do recorte ({p['x']}, {p['y']})")
        u = m.get("incertezaPx")
        if not isinstance(u, (int, float)) or not 0 < u <= 60:
            e.append(f"{i}: incertezaPx ausente ou fora de (0, 60]")
        if i.startswith("traco"):
            e.append(f"{i}: o traço da fratura não entra na referência (p deve ser null)")
    faltam = [i for i in ids if i not in vistos]
    if faltam:
        e.append(f"ids do esquema ausentes: {faltam}")
    pts = {m["id"]: m["p"] for m in r.get("marcos") or [] if m.get("p")}
    sem = [i for i in ESSENCIAIS[ferr] if i not in pts]
    if sem:
        e.append(f"marcos essenciais sem ponto: {sem}")
    return e


def validar_manifesto(caminho: Path, imagens: Path | None = None) -> tuple[list[str], int]:
    man = json.loads(caminho.read_text(encoding="utf-8"))
    erros = []
    ferr = man.get("ferramenta")
    if man.get("formato") != "ortoquestoes.referencias" or man.get("versao") != 1:
        erros.append(f"{caminho.name}: formato do manifesto deve ser ortoquestoes.referencias v1")
    if ferr not in IDS:
        return erros + [f"{caminho.name}: ferramenta desconhecida {ferr!r}"], 0
    if man.get("esquema") != IDS[ferr]:
        erros.append(f"{caminho.name}: esquema diferente dos ids do app")
    regs = man.get("registros") or []
    sha, sha1, pac, arqs = {}, {}, {}, {}
    for r in regs:
        img = r.get("imagem") or {}
        nome = img.get("arquivo", "?")
        erros += [f"{caminho.name}: {nome}: {x}" for x in validar_registro(r, ferr)]
        for chave, tab, rot in ((img.get("sha256"), sha, "imagem repetida (sha256)"), (img.get("sha1Commons"), sha1, "imagem repetida (sha1 do Commons)"),
                                (img.get("paciente"), pac, "paciente repetido"), (nome, arqs, "arquivo repetido")):
            if chave:
                if chave in tab:
                    erros.append(f"{caminho.name}: {rot}: {tab[chave]} e {nome}")
                tab[chave] = nome
        if imagens is not None:
            f = imagens / ferr / nome
            if not f.exists():
                erros.append(f"{caminho.name}: {nome}: cópia não encontrada em {f.parent}")
            elif hashlib.sha256(f.read_bytes()).hexdigest() != img.get("sha256Salva"):
                erros.append(f"{caminho.name}: {nome}: sha256 da cópia salva diferente")
    if len(regs) < MIN_POR_FERRAMENTA:
        erros.append(f"{caminho.name}: só {len(regs)} registros (mínimo {MIN_POR_FERRAMENTA})")
    return erros, len(regs)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("arquivos", nargs="*")
    ap.add_argument("--imagens", help="pasta das cópias (ex.: ~/oq-ia/referencias) para conferir o sha256 delas")
    a = ap.parse_args()
    arqs = [Path(x) for x in a.arquivos] or sorted(PASTA.glob("*.json"))
    imagens = Path(a.imagens).expanduser() if a.imagens else None
    total = []
    for c in arqs:
        erros, n = validar_manifesto(c, imagens)
        print(f"{c.name}: {n} registros, {len(erros)} erro(s)")
        total += erros
    for e in total:
        print("  ERRO", e)
    return 1 if total else 0


if __name__ == "__main__":
    sys.exit(main())
