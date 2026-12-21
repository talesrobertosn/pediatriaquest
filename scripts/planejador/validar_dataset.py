"""Validação local do manifesto v1 de RX. Consulte docs/planejador/DATASET-MARCOS.md."""
import argparse
import hashlib
import json
import math
import re
import sys
from collections import Counter
from pathlib import Path, PureWindowsPath

REGIOES = {
    "ombro", "cotovelo", "punho-mao", "coluna", "pelve-quadril",
    "quadril-infantil", "joelho", "perna-eixo", "tornozelo-pe",
}
VISTAS = ("ap", "pa", "perfil", "axial", "obliqua")
SPLITS = ("treino", "validacao", "teste")


def exigir(condicao, motivo):
    if not condicao:
        raise ValueError(motivo)


def objeto_unico(pares):
    obj = dict(pares)
    exigir(len(obj) == len(pares), "chave JSON repetida")
    return obj


def texto(obj, campo):
    valor = obj.get(campo)
    exigir(isinstance(valor, str) and valor.strip() and valor == valor.strip()
           and not valor.startswith("<") and valor.casefold() not in {
               "?", "-", "n/a", "desconhecida", "desconhecido", "pendente", "unknown", "sem licença", "null", "none"
           },
           f"{campo} ausente ou inválido")
    return valor


def conferir_arquivo(base, arquivo, esperado):
    caminho = Path(arquivo)
    exigir(not PureWindowsPath(arquivo).anchor and not caminho.anchor
           and ".." not in PureWindowsPath(arquivo).parts, "arquivo deve ser relativo ao manifesto")
    if base is None:
        return
    try:
        destino = (base / caminho).resolve(strict=True)
        exigir(destino.is_relative_to(base) and destino.is_file(), "arquivo fora da pasta ou inválido")
        sha = hashlib.sha256()
        with destino.open("rb") as fluxo:
            for bloco in iter(lambda: fluxo.read(1024 * 1024), b""):
                sha.update(bloco)
        exigir(sha.hexdigest() == esperado, "sha256 não confere com o arquivo")
    except (OSError, RuntimeError) as exc:
        raise ValueError("arquivo ausente ou inacessível") from exc


def validar_marcos(rx):
    for campo in ("largura", "altura"):
        exigir(type(rx.get(campo)) is int and rx[campo] > 0, f"{campo} deve ser inteiro positivo")
    marcos = rx.get("marcos")
    exigir(isinstance(marcos, dict) and marcos, "marcos ausentes ou inválidos")
    for nome, ponto in marcos.items():
        exigir(re.fullmatch(r"[A-Za-z0-9_-]+", nome), "identificador de marco inválido")
        exigir(isinstance(ponto, dict) and type(ponto.get("visivel")) is bool,
               f"{nome}.visivel deve ser booleano")
        for eixo, tamanho in (("x", rx["largura"]), ("y", rx["altura"])):
            valor = ponto.get(eixo)
            if ponto["visivel"]:
                exigir((type(valor) is int or (type(valor) is float and math.isfinite(valor)))
                       and 0 <= valor < tamanho, f"{nome}.{eixo} ausente, não finito ou fora da imagem")
            else:
                exigir(valor is None, f"{nome} invisível não pode ter coordenadas")
    return frozenset(marcos)


def validar(manifesto, base=None):
    """Com base=None, valida somente os dados declarados."""
    exigir(isinstance(manifesto, dict) and type(manifesto.get("versao")) is int
           and manifesto["versao"] == 1, "esperado manifesto de versão 1")
    imagens = manifesto.get("imagens")
    exigir(isinstance(imagens, list) and imagens, "imagens ausentes ou vazias")
    vistos = {}
    esquemas = {}
    totais = Counter()
    for indice, rx in enumerate(imagens):
        try:
            exigir(isinstance(rx, dict), "registro inválido")
            split = texto(rx, "split")
            regiao, vista = texto(rx, "regiao"), texto(rx, "vista")
            exigir(split in SPLITS, "split inválido")
            exigir(regiao in REGIOES and vista in VISTAS, "regiao ou vista inválida")
            texto(rx, "origem")
            texto(rx, "licenca")
            paciente = texto(rx, "paciente_id").casefold()
            exigir(re.fullmatch(r"[a-z0-9_-]+", paciente), "paciente_id deve ser um código opaco")
            sha = texto(rx, "sha256").lower()
            exigir(re.fullmatch(r"[a-f0-9]{64}", sha), "sha256 inválido")
            # O mesmo paciente pode ter várias regiões e vistas. A divisão é global.
            for campo, valor in (("paciente_id", paciente), ("sha256", sha)):
                anterior, pos = vistos.setdefault((campo, valor), (split, indice))
                exigir(anterior == split, f"{campo} também em imagens[{pos}] de outro split")
            nomes = validar_marcos(rx)
            exigir(esquemas.setdefault((regiao, vista), nomes) == nomes,
                   "conjunto de marcos divergente para esta região e vista")
            conferir_arquivo(base, texto(rx, "arquivo"), sha)
            totais[regiao, vista, split] += 1
        except ValueError as exc:
            raise ValueError(f"imagens[{indice}] — {exc}") from exc
    for split in SPLITS:
        exigir(any(chave[2] == split for chave in totais), f"split vazio — {split}")
    return totais


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifesto", type=Path)
    parser.add_argument("--somente-manifesto", action="store_true", help="não abre os arquivos de imagem")
    args = parser.parse_args()
    try:
        with args.manifesto.open(encoding="utf-8-sig") as fluxo:
            dados = json.load(fluxo, object_pairs_hook=objeto_unico)
        totais = validar(dados, None if args.somente_manifesto else args.manifesto.parent.resolve())
    except OSError:
        print("Manifesto inacessível.", file=sys.stderr)
        return 1
    except ValueError as exc:
        print(f"Manifesto inválido — {exc}", file=sys.stderr)
        return 1
    print("Somente manifesto." if args.somente_manifesto else "Manifesto e hashes conferidos.")
    print("regiao vista", *SPLITS)
    for regiao, vista in sorted({(r, v) for r, v, _ in totais}):
        print(regiao, vista, *(totais[regiao, vista, s] for s in SPLITS))
    return 0


if __name__ == "__main__":
    sys.exit(main())
