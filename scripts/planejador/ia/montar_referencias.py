"""Monta o manifesto das radiografias de REFERÊNCIA do Medir sozinho (docs/planejador/referencias/<ferramenta>.json).

As imagens ficam FORA do git, em ~/oq-ia/referencias/<ferramenta>/ (JPEG reduzido a 1600 px no lado maior), com:
  meta.json       por arquivo: largura/altura ORIGINAIS, escala da cópia salva, sha256 do ORIGINAL, fonte, licença, autor,
                  paciente (quando a fonte diz), lado, idade, mmPorPx (quando a fonte dá o tamanho do pixel)
  anotacoes.json  por arquivo: {"marcos": {id: [x, y, incertezaPx] | null}, "nota"?} ou {"pulada": motivo}
Coordenadas em px da imagem ORIGINAL. Cada registro segue o formato "ortoquestoes.marcos" v1 (treino/marcos_formato.py
do ramo claude/planejador-treino), com dois campos a mais por marco: incertezaPx e, no registro, "referencia".

  python3 scripts/planejador/ia/montar_referencias.py [--pasta ~/oq-ia/referencias] radio-distal@PA ...
"""
from __future__ import annotations

import argparse
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[3]
DESTINO = RAIZ / "docs/planejador/referencias"

# ids do app (src/planejador/v2/fraturas/Fratura.tsx, marcosDoMotor) por ferramenta; tracoA/B só para casar com o
# esquema do PC (treino/esquemas/tornozelo.json): sempre null, o traço é da fratura, não da anatomia
ESQUEMAS = {
    "radio-distal@PA": {"regiao": "punho", "incidencia": "PA", "marcos": {
        "eixoA": "eixo do rádio na PA, proximal", "eixoB": "eixo do rádio na PA, distal",
        "estiloide": "ponta do estiloide radial", "cantoUlnar": "canto ulnar do rádio",
        "cabecaUlna": "superfície distal da ulna"}},
    "radio-distal@perfil": {"regiao": "punho", "incidencia": "perfil", "marcos": {
        "eixoLA": "eixo do rádio no perfil, proximal", "eixoLB": "eixo do rádio no perfil, distal",
        "bordaVolar": "borda volar", "bordaDorsal": "borda dorsal",
        "corVol": "cortical volar da diáfise (perfil)", "corDor": "cortical dorsal da diáfise (perfil)",
        "gotaBase": "gota de lágrima, base", "gotaPonta": "gota de lágrima, ponta"}},
    "tornozelo": {"regiao": "tornozelo", "incidencia": "AP", "marcos": {
        "plafondA": "plafond, ponta lateral", "plafondB": "plafond, ponta medial",
        "domoA": "cúpula do tálus, lateral", "domoB": "cúpula do tálus, medial",
        "cecA": "borda medial do tálus", "cecB": "face interna do maléolo medial",
        "tfA": "borda medial da fíbula", "tfB": "assoalho da incisura fibular da tíbia",
        "tracoA": "traço da fíbula, ponta 1 (sempre null nas referências)", "tracoB": "traço da fíbula, ponta 2 (sempre null)",
        "tubAnt": "tubérculo anterior da tíbia, borda lateral", "fibLat": "borda lateral da fíbula",
        "fibMed": "borda medial da fíbula, acima", "malLat": "ponta do maléolo lateral",
        "malMed": "ponta do maléolo medial", "procLat": "processo lateral do tálus",
        "fibLatP": "cortical lateral da fíbula, bem acima do traço", "tibMed": "cortical medial da tíbia, 2 a 3 cm acima do plafond"}},
}


def sha256(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def registro(ferr: str, arq: str, m: dict, a: dict, pasta: Path) -> dict:
    esq = ESQUEMAS[ferr]
    marcos = []
    for id_, desc in esq["marcos"].items():
        v = a["marcos"].get(id_)
        if v:
            marcos.append({"id": id_, "p": {"x": round(float(v[0]), 1), "y": round(float(v[1]), 1)}, "confianca": 1.0,
                           "incertezaPx": round(float(v[2] if len(v) > 2 else 10), 1), "motivo": "manual (Mac, vista ampliada com grade), conferido"})
        else:
            marcos.append({"id": id_, "p": None, "confianca": 0.0, "motivo": "não visível com segurança" if not id_.startswith("traco") else "traço da fratura: fora da referência"})
    img = {"arquivo": arq, "caminho": None, "largura": int(m["largura"]), "altura": int(m["altura"]), "recorte": a.get("recorte") or m.get("recorte"),
           "sha256": m["sha256"], "mmPorPx": m.get("mmPorPx"), "fonte": m["fonte"], "licenca": m["licenca"],
           "licencaUrl": m.get("licencaUrl"), "autor": m["autor"], "paciente": m.get("paciente"), "lado": m.get("lado"),
           "idade": m.get("idade"), "escalaSalva": m["escala"], "sha256Salva": sha256(pasta / arq)}
    for k in ("sha1Commons", "sha256De"):
        if m.get(k):
            img[k] = m[k]
    return {"formato": "ortoquestoes.marcos", "versao": 1, "ferramenta": ferr, "regiao": esq["regiao"], "incidencia": m.get("incidencia") or esq["incidencia"],
            "imagem": img, "marcos": marcos, "origem": "manual", "anotador": "Claude (Mac), por análise de imagem ampliada",
            "criadoEm": datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
            "notas": " ".join(x for x in (m.get("obs", ""), a.get("nota", "")) if x).strip(), "referencia": True}


def montar(ferr: str, base: Path) -> dict:
    pasta = base / ferr
    meta = json.loads((pasta / "meta.json").read_text(encoding="utf-8"))
    anot = json.loads((pasta / "anotacoes.json").read_text(encoding="utf-8"))
    regs, puladas = [], []
    for arq in sorted(meta):
        a = anot.get(arq)
        if not a:
            continue
        if a.get("pulada"):
            puladas.append({"arquivo": arq, "fonte": meta[arq]["fonte"], "motivo": a["pulada"]})
        elif a.get("marcos"):
            regs.append(registro(ferr, arq, meta[arq], a, pasta))
    esq = ESQUEMAS[ferr]
    return {"formato": "ortoquestoes.referencias", "versao": 1, "ferramenta": ferr, "regiao": esq["regiao"], "incidencia": esq["incidencia"],
            "esquema": list(esq["marcos"]), "descricoes": esq["marcos"],
            "imagens": f"fora do git: ~/oq-ia/referencias/{ferr}/ (JPEG ≤ 1600 px, qualidade 90; coordenadas em px do ORIGINAL)",
            "registros": regs, "puladas": puladas}


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("ferramentas", nargs="+")
    ap.add_argument("--pasta", default=str(Path.home() / "oq-ia/referencias"))
    arg = ap.parse_args()
    DESTINO.mkdir(parents=True, exist_ok=True)
    for f in arg.ferramentas:
        man = montar(f, Path(arg.pasta).expanduser())
        (DESTINO / f"{f}.json").write_text(json.dumps(man, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print(f, len(man["registros"]), "registros,", len(man["puladas"]), "puladas")
