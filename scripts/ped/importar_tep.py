#!/usr/bin/env python3
"""
Importa as provas do TEP (Título de Especialista em Pediatria, SBP) para o acervo do site.

Lê Biblioteca/provas/TEP-SBP (fora do git, só leitura) e gera public/acervo/:
indice.json, busca.json, letras.json, temas/<slug>.json e comentarios/<slug>.json,
além das figuras das questões em public/imagens/tep/ e do relatório docs/ACERVO-TEP.md.

Uso:
  python scripts/ped/importar_tep.py                gera o acervo e o relatório, e valida
  python scripts/ped/importar_tep.py --classificar  refaz a passada de regras em classificacao_tep.json
                                                    (as entradas "lida" nunca são tocadas)
  python scripts/ped/importar_tep.py --pendentes    lista as questões ainda sem classificação
  python scripts/ped/importar_tep.py --origem PASTA outra pasta de origem

Reexecutável e determinístico: a mesma origem e a mesma classificação dão os mesmos arquivos.
Fidelidade: enunciado, alternativas, gabarito e comentário da SBP não são reescritos; só se desfazem
quebras de linha e hifenização do PDF (tep_texto.py) e as correções pontuais de extração listadas em CORRECOES.
"""

from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import re
import shutil
import struct
import sys
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))
from tep_regras import REGRAS  # noqa: E402
from tep_texto import Normalizador  # noqa: E402

RAIZ = AQUI.parent.parent
ORIGEM_PADRAO = RAIZ.parent / "Biblioteca" / "provas" / "TEP-SBP"
DIR_ACERVO = RAIZ / "public" / "acervo"
DIR_IMAGENS = RAIZ / "public" / "imagens"
CAMINHO_CLASSIFICACAO = AQUI / "classificacao_tep.json"
CAMINHO_ESPECIALIDADE = RAIZ / "src" / "especialidade" / "ped.ts"
CAMINHO_RELATORIO = RAIZ / "docs" / "ACERVO-TEP.md"

PROVA = "TEP"
OUTROS = {"slug": "outros", "nome": "Outros temas"}
LETRAS = ["A", "B", "C", "D", "E"]

# Correções pontuais de extração, conferidas no PDF: a camada de texto do arquivo da SBP perdeu a
# ligadura "fi"/"fl" nestes pontos (na página impressa a palavra está inteira). id -> [(de, para)].
CORRECOES: dict[str, list[tuple[str, str]]] = {
    "tep-2018-27": [("insuciência", "insuficiência")],
    "tep-2018-28": [("superciais", "superficiais")],
    "tep-2019-36": [("re exo", "reflexo"), ("calci cadas", "calcificadas"), ("calcicação", "calcificação")],
}

# Enunciado que cita figura, gráfico ou tabela; se a figura não veio, a questão fica com figuraPendente.
RE_CITA_FIGURA = re.compile(
    r"figuras?\b|\bfotos?\b|fotografia|imagem (abaixo|a seguir|acima)|imagens (abaixo|a seguir)|"
    r"(gr[áa]fico|tabela|quadro|tra[çc]ado|radiografia|eletrocardiograma|ecg|heredograma|curva) (abaixo|a seguir|acima|ao lado|anexa)|"
    r"(abaixo|a seguir)[^.]{0,40}(gr[áa]fico|tra[çc]ado|radiografia|eletrocardiograma|heredograma)|"
    r"observe (a|o|as|os) |mostrad[ao]s? (abaixo|a seguir|na|no)\b",
    re.IGNORECASE,
)


def sem_acento(texto: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", texto) if unicodedata.category(c) != "Mn")


def normalizar(texto: str) -> str:
    return sem_acento(texto).lower()


def gravar_json(caminho: Path, dados, compacto: bool = False) -> None:
    caminho.parent.mkdir(parents=True, exist_ok=True)
    if compacto:
        texto = json.dumps(dados, ensure_ascii=False, separators=(",", ":"))
    else:
        texto = json.dumps(dados, ensure_ascii=False, indent=2)
    caminho.write_text(texto + "\n", encoding="utf-8", newline="\n")


def ler_temas() -> list[dict]:
    """As grandes áreas, na ordem e com os nomes de src/especialidade/ped.ts, mais "Outros temas"."""
    fonte = CAMINHO_ESPECIALIDADE.read_text(encoding="utf-8")
    bloco = re.search(r"areas:\s*\[(.*?)\]", fonte, re.S)
    if not bloco:
        raise SystemExit("Não achei a lista de áreas em src/especialidade/ped.ts")
    temas = [
        {"slug": slug, "nome": nome}
        for slug, nome in re.findall(r"slug:\s*'([^']+)',\s*nome:\s*'([^']+)'", bloco.group(1))
    ]
    if len(temas) < 5:
        raise SystemExit("Lista de áreas de ped.ts veio curta demais; confira o arquivo.")
    return temas + [OUTROS]


def id_da(q: dict) -> str:
    return f"tep-{q['ano']}-{q['numero']:02d}"


def carregar_origem(origem: Path) -> tuple[list[dict], Path]:
    """A revisão mais nova (revisao-02) quando existe; senão, o questoes.json da raiz."""
    for candidato in (origem / "revisao-02" / "questoes.json", origem / "questoes.json"):
        if candidato.exists():
            dados = json.loads(candidato.read_text(encoding="utf-8"))
            dados.sort(key=lambda q: (q["ano"], q["numero"]))
            return dados, candidato
    raise SystemExit(f"Não achei questoes.json em {origem}")


def separar(dados: list[dict]) -> tuple[list[dict], list[tuple[dict, str]]]:
    """Quem entra e quem fica de fora (com o motivo)."""
    entram, fora = [], []
    for q in dados:
        if q.get("tipo", "objetiva") != "objetiva":
            fora.append((q, "não é questão objetiva"))
        elif not q.get("gabarito"):
            motivo = "anulada pela SBP, sem gabarito publicado no PDF"
            if not q.get("alternativas"):
                motivo += " (o caderno comentado nem traz as alternativas)"
            fora.append((q, motivo))
        elif len(q.get("alternativas") or {}) < 4 or q["gabarito"] not in q["alternativas"]:
            fora.append((q, "alternativas incompletas na extração"))
        else:
            entram.append(q)
    return entram, fora


def criar_normalizador(dados: list[dict]) -> Normalizador:
    textos: list[str] = []
    for q in dados:
        textos += [q.get("enunciado") or "", q.get("contexto") or "", q.get("comentario_sbp") or ""]
        textos += list((q.get("alternativas") or {}).values())
    return Normalizador(textos)


def enunciado_de(q: dict, n: Normalizador) -> str:
    enunciado = n.texto(q["enunciado"])
    contexto = n.texto(q.get("contexto"))
    if not contexto:
        return enunciado
    # Caso compartilhado por várias questões: o texto comum vem antes, como no caderno.
    if q.get("questao_contexto") and re.match(r"(?i)em rela[çc][ãa]o [àa] quest[ãa]o anterior", enunciado):
        return f"[Enunciado da questão {q['questao_contexto']}, a que esta se refere]\n\n{contexto}\n\n{enunciado}"
    return f"{contexto}\n\n{enunciado}"


# ---------------------------------------------------------------- classificação

def pontuar(q: dict, n: Normalizador) -> dict[str, dict[str, int]]:
    """tema -> assunto -> pontos. Enunciado e alternativa certa valem 3 por regra; o resto, 1."""
    nucleo = normalizar(enunciado_de(q, n) + " \n " + n.texto(q["alternativas"][q["gabarito"]]))
    resto = normalizar(
        " \n ".join(n.texto(v) for k, v in q["alternativas"].items() if k != q["gabarito"])
        + " \n " + n.texto(q.get("comentario_sbp"))
    )
    tudo = nucleo + " " + resto
    pontos: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    for tema, assunto, expressao, contexto in REGRAS:
        if contexto and not re.search(contexto, tudo):
            continue
        no_nucleo = len(re.findall(expressao, nucleo))
        no_resto = len(re.findall(expressao, resto))
        # Sem sinal no enunciado nem no gabarito, a regra não conta: distrator e comentário só reforçam.
        if no_nucleo:
            pontos[tema][assunto] += min(no_nucleo, 3) * 3 + min(no_resto, 3)
    return pontos


def decidir_por_regra(q: dict, n: Normalizador) -> tuple[str, str] | None:
    pontos = pontuar(q, n)
    if not pontos:
        return None
    totais = sorted(((sum(a.values()), tema) for tema, a in pontos.items()), reverse=True)
    melhor, tema = totais[0]
    segundo = totais[1][0] if len(totais) > 1 else 0
    # Só decide quando há sinal no enunciado ou no gabarito e nenhum outro tema chega perto.
    if segundo * 2 > melhor:
        return None
    assuntos = sorted(((v, a) for a, v in pontos[tema].items()), reverse=True)
    if len(assuntos) > 1 and assuntos[1][0] * 2 > assuntos[0][0]:
        return None
    return tema, assuntos[0][1]


def ler_classificacao() -> dict[str, dict]:
    if not CAMINHO_CLASSIFICACAO.exists():
        return {}
    return json.loads(CAMINHO_CLASSIFICACAO.read_text(encoding="utf-8"))


def classificar(entram: list[dict], n: Normalizador) -> None:
    atual = ler_classificacao()
    nova: dict[str, dict] = {}
    for q in entram:
        ident = id_da(q)
        if atual.get(ident, {}).get("confianca") == "lida":
            nova[ident] = atual[ident]
            continue
        decisao = decidir_por_regra(q, n)
        if decisao:
            nova[ident] = {"tema": decisao[0], "subtema": decisao[1], "confianca": "regra"}
    gravar_json(CAMINHO_CLASSIFICACAO, nova)
    regra = sum(1 for c in nova.values() if c["confianca"] == "regra")
    print(f"Classificação: {regra} por regra, {len(nova) - regra} lidas, {len(entram) - len(nova)} pendentes de leitura")


def pendentes(entram: list[dict], n: Normalizador) -> None:
    atual = ler_classificacao()
    for q in entram:
        if id_da(q) in atual:
            continue
        pontos = pontuar(q, n)
        dica = "; ".join(f"{t}:{'/'.join(a)}" for t, a in pontos.items())
        print(f"{id_da(q)} | {enunciado_de(q, n)[:330]} || R: {n.texto(q['alternativas'][q['gabarito']])[:110]} || {dica[:160]}")
