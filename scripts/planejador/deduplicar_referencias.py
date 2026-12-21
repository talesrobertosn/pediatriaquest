"""Lista possíveis repetições de ortoquestoes.marcos v1 em JSONL, sem modificar os acervos."""
import argparse
import hashlib
import json
import os
import sys
import warnings
from dataclasses import dataclass
from pathlib import Path, PureWindowsPath

import numpy as np
from PIL import Image

# Coeficientes de baixa frequência da DCT-II de 32 amostras.
DCT = np.cos(np.pi / 32 * np.outer(np.arange(8), np.arange(32) + 0.5))


def phash(imagem):
    # A conversão direta para L satura pixels acima de 255 em RX de 16 bits.
    if imagem.mode.startswith("I") or imagem.mode == "F":
        pixels = np.asarray(imagem, dtype=np.float64)
        if not np.isfinite(pixels).all():
            raise Invalido("intensidade não finita")
        faixa = np.ptp(pixels)
        if faixa > 0:
            imagem = Image.fromarray(np.rint((pixels - pixels.min()) * 255 / faixa).astype(np.uint8))
    cinza = imagem.convert("L").resize((32, 32), Image.Resampling.LANCZOS)
    coef = np.round(DCT @ np.asarray(cinza, dtype=np.float64) @ DCT.T, 8)
    return int.from_bytes(np.packbits(coef > np.median(coef)).tobytes(), "big")


class Invalido(ValueError):
    pass


def interno(raiz, caminho):
    # Não siga caminhos de rede ou links para fora da pasta informada.
    if not caminho.is_relative_to(raiz):
        raise Invalido("caminho externo")
    real = caminho.resolve()
    if not real.is_relative_to(raiz):
        raise Invalido("destino externo")
    return real


def localizar(raiz, anotacao, imagem):
    nome = imagem.get("caminho") or imagem.get("arquivo")
    if not isinstance(nome, str) or not nome.strip() or PureWindowsPath(nome).drive.startswith("\\\\"):
        raise Invalido("caminho ausente ou de rede")
    if imagem.get("caminho"):
        return interno(raiz, anotacao.parent / nome)
    candidatos = {interno(raiz, pasta / nome) for pasta in (anotacao.parent, raiz / "imagens")}
    existentes = [p for p in candidatos if p.is_file()]
    if len(existentes) != 1:
        raise Invalido("arquivo ausente ou ambíguo")
    return existentes[0]


@dataclass(frozen=True)
class Referencia:
    identificador: str
    sha: str
    hash_visual: int
    caixa: tuple
    dimensoes: tuple = ()
    escalas: tuple = ()


def recortes_centrais(imagem):
    # Uma DCT por escala e imagem, nunca por par. Evita repetir caixas em imagens pequenas.
    w, h = imagem.size
    anterior = (0, 0, w, h)
    for escala in (95, 90, 80, 70):
        x, y = round(w * (100 - escala) / 200), round(h * (100 - escala) / 200)
        caixa = (x, y, w - x, h - y)
        if caixa != anterior:
            yield escala, phash(imagem.crop(caixa))
            anterior = caixa


def ler(raiz, anotacao, identificador, recortes=False):
    caminho = interno(raiz, anotacao)
    if not caminho.is_file():
        raise Invalido("anotação não é arquivo")
    reg = json.loads(caminho.read_text(encoding="utf-8-sig"))
    if not (isinstance(reg, dict) and reg.get("formato") == "ortoquestoes.marcos"
            and type(reg.get("versao")) is int and reg["versao"] == 1
            and isinstance(reg.get("imagem"), dict) and isinstance(reg.get("marcos"), list)):
        raise Invalido("esperado ortoquestoes.marcos v1")
    img = reg["imagem"]
    arquivo = localizar(raiz, caminho, img)
    if not arquivo.is_file():
        raise Invalido("imagem ausente")
    with arquivo.open("rb") as fluxo:
        digest = hashlib.sha256()
        for bloco in iter(lambda: fluxo.read(1024 * 1024), b""):
            digest.update(bloco)
        sha = digest.hexdigest()
        declarado = img.get("sha256")
        if declarado is not None and str(declarado).lower() != sha:
            raise Invalido("sha256 divergente")
        fluxo.seek(0)
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(fluxo, formats=("JPEG", "PNG", "WEBP", "TIFF", "BMP")) as im:
                w, h = im.size
                if (img.get("largura"), img.get("altura")) != (w, h):
                    raise Invalido("dimensões divergentes")
                caixa = img.get("recorte")
                if caixa is None:
                    caixa = [0, 0, w, h]
                if not (isinstance(caixa, list) and len(caixa) == 4
                        and all(type(x) is int for x in caixa)
                        and 0 <= caixa[0] < caixa[2] <= w and 0 <= caixa[1] < caixa[3] <= h):
                    raise Invalido("recorte inválido")
                amostra = im.crop(caixa) if img.get("recorte") is not None else im
                visual = phash(amostra)
                escalas = ((100, visual), *recortes_centrais(amostra)) if recortes else ()
    return Referencia(identificador, sha, visual, tuple(caixa), (w, h), escalas)


def comparar(a, b, limite):
    distancia = (a.hash_visual ^ b.hash_visual).bit_count()
    if a.sha == b.sha:
        tipo = "sha256" if a.caixa == b.caixa else "mesma_fonte_recortes_distintos"
    elif distancia <= limite:
        tipo = "phash"
    elif a.escalas and b.escalas:
        # Compara as escalas nas duas direções e informa uma única sugestão por par.
        melhor = limite + 1
        for ea, ha in a.escalas:
            for eb, hb in b.escalas:
                d = (ha ^ hb).bit_count()
                if d < melhor and min(ha.bit_count(), hb.bit_count()) > 1:
                    melhor, escalas = d, (ea, eb)
        if melhor > limite:
            return None
        return {"tipo": "phash_recorte", "a": a.identificador, "b": b.identificador,
                "distancia": melhor, "distancia_original": distancia,
                "escala_a": escalas[0], "escala_b": escalas[1]}
    else:
        return None
    return {"tipo": tipo, "a": a.identificador, "b": b.identificador, "distancia": distancia}


def emitir(**campos):
    print(json.dumps(campos, ensure_ascii=True))


def falha_leitura(erro):
    raise erro


def executar(raizes, limite, recortes=False):
    referencias = []
    erros = pares = pendentes = 0
    for numero, raiz in enumerate(raizes, 1):
        prefixo = f"r{numero}/"
        antes = len(referencias)
        try:
            pasta = interno(raiz, raiz / "anotacoes")
            for atual, dirs, nomes in os.walk(pasta, onerror=falha_leitura):
                # Evita ciclos e junções de diretórios, inclusive no Windows.
                dirs.sort()
                for nome in dirs.copy():
                    sub = Path(atual) / nome
                    if sub.resolve() != sub:
                        dirs.remove(nome)
                        erros += 1
                        emitir(tipo="erro", id=prefixo + sub.relative_to(pasta).as_posix(),
                               motivo="link de diretório ignorado")
                for nome in sorted(nomes):
                    if not nome.lower().endswith(".json"):
                        continue
                    arquivo = Path(atual) / nome
                    ident = prefixo + arquivo.relative_to(pasta).as_posix()
                    try:
                        ref = ler(raiz, arquivo, ident, recortes)
                    except (ValueError, OSError, RuntimeError, SyntaxError, Image.DecompressionBombError,
                            Image.DecompressionBombWarning) as exc:
                        erros += 1
                        motivo = str(exc) if isinstance(exc, Invalido) else "falha ao ler JSON ou imagem"
                        emitir(tipo="erro", id=ident, motivo=motivo)
                        continue
                    for outra in referencias:
                        par = comparar(outra, ref, limite)
                        if par:
                            if recortes and par["tipo"] in ("phash", "phash_recorte") and any(
                                    abs(x - y) > 4 for x, y in zip(outra.dimensoes, ref.dimensoes)):
                                par["origem"] = par["tipo"]
                                par["tipo"] = "pendente_geometria"
                                pendentes += 1
                            else:
                                pares += 1
                            emitir(**par, dimensoes_a=outra.dimensoes, dimensoes_b=ref.dimensoes)
                    referencias.append(ref)
            if len(referencias) == antes:
                raise Invalido("sem referências legíveis")
        except (OSError, RuntimeError, Invalido):
            erros += 1
            emitir(tipo="erro", id=prefixo, motivo="pasta de anotações inacessível ou sem referências válidas")
    emitir(tipo="resumo", referencias=len(referencias), pares=pares, erros=erros, limite=limite,
           **({"pendentes_geometria": pendentes} if pendentes else {}))
    return int(erros > 0)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raiz", type=Path, action="append", required=True,
                        help="pasta local que contém anotacoes/ e imagens, repetível")
    parser.add_argument("--limite", type=int, default=6, help="distância máxima de Hamming (0 a 64)")
    parser.add_argument("--recortes-centrais", action="store_true",
                        help="busca candidatos adicionais por pHash em várias escalas")
    args = parser.parse_args()
    if not 0 <= args.limite <= 64:
        parser.error("limite deve estar entre 0 e 64")
    if any(PureWindowsPath(r).drive.startswith("\\\\") for r in args.raiz):
        parser.error("informe raízes locais")
    raizes = [r.resolve() for r in args.raiz]
    if len(set(raizes)) != len(raizes) or any(not r.is_dir() for r in raizes):
        parser.error("informe pastas existentes e distintas")
    return executar(raizes, args.limite, args.recortes_centrais)


if __name__ == "__main__":
    sys.exit(main())
