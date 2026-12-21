"""
Normalização de texto das provas do TEP extraídas de PDF.

Só desfaz o que a diagramação em colunas introduziu: quebras de linha, hifenização
de fim de linha, hífen discricionário (U+00AD) e a ligadura "fi"/"fl" separada por
espaço. Nunca reescreve, resume ou corrige o conteúdo.

A decisão "junta ou mantém o hífen" usa o vocabulário do próprio acervo: se a
palavra inteira aparece em outro ponto sem quebra, junta; se aparece com hífen,
mantém. O que o vocabulário não resolve cai na regra padrão (juntar) e pode ser
fixado à mão em EXCECOES.
"""

from __future__ import annotations

import re
from collections import Counter

LETRA = "A-Za-zÀ-ÖØ-öø-ÿ"
RE_PALAVRA = re.compile(rf"[{LETRA}]+(?:-[{LETRA}]+)*")
# Hífen comum ou discricionário no fim da linha, seguido da continuação.
RE_QUEBRA = re.compile(rf"([{LETRA}0-9]+)[-\u00ad][ \t]*\n[ \t]*(-?)([{LETRA}0-9]+)")
# Nos comentários a quebra já virou espaço: "oxigê- nio", "aumen\u00ad to".
RE_QUEBRA_ESPACO = re.compile(rf"([{LETRA}]+)(?:-|\u00ad) (-?)([{LETRA}]+)")
RE_LIGADURA = re.compile(r"\b(\w*(?:fi|fl)) (?=[a-záéíóúâêôãõçü])")

ENCLITICOS = {
    "se", "lo", "la", "los", "las", "lhe", "lhes", "me", "te", "nos", "o", "a", "os", "as",
    "no", "na", "nas",
}

# (antes, depois) em minúsculas -> True (mantém o hífen) ou False (junta).
# Casos que o vocabulário do acervo não resolve e foram conferidos à mão.
EXCECOES: dict[tuple[str, str], bool] = {
    ("bacitracina", "neomicina"): True,
    ("pós", "estreptocócica"): True,
    ("eritemato", "descamativa"): True,
    ("fuso", "espiralar"): True,
    ("centro", "parietal"): True,
    ("parieto", "temporal"): True,
}

# Hífen que é sinal ou travessão, não hifenização: o trecho fica exatamente como está.
INTOCAVEIS = {("igm", "para"), ("compensado", "irritado"), ("física", "dança"), ("laboratório", "acidose")}


class Normalizador:
    def __init__(self, textos: list[str]):
        self.inteiras: Counter[str] = Counter()
        self.hifenizadas: Counter[str] = Counter()
        self.indecisos: Counter[tuple[str, str]] = Counter()
        for texto in textos:
            limpo = RE_QUEBRA.sub(" ", texto.replace("\u00ad ", " "))
            limpo = RE_QUEBRA_ESPACO.sub(" ", limpo)
            limpo = RE_LIGADURA.sub(r"\1", limpo)
            for palavra in RE_PALAVRA.findall(limpo):
                p = palavra.lower()
                if "-" in p:
                    self.hifenizadas[p] += 1
                else:
                    self.inteiras[p] += 1

    def _manter_hifen(self, antes: str, depois: str, duplo: bool) -> bool:
        if duplo:
            return True
        a, d = antes.lower(), depois.lower()
        if (a, d) in EXCECOES:
            return EXCECOES[(a, d)]
        if any(c.isdigit() for c in antes + depois):
            return True
        if depois[0].isupper() or (antes.isupper() and len(antes) > 1):
            return True
        junta, hifen = self.inteiras[a + d], self.hifenizadas[f"{a}-{d}"]
        if junta and junta >= hifen:
            return False
        if hifen:
            return True
        if d in ENCLITICOS:
            return True
        self.indecisos[(a, d)] += 1
        return False

    def _resolver(self, m: re.Match) -> str:
        antes, duplo, depois = m.group(1), m.group(2), m.group(3)
        if (antes.lower(), depois.lower()) in INTOCAVEIS:
            return f"{antes}- {depois}"
        return antes + ("-" if self._manter_hifen(antes, depois, bool(duplo)) else "") + depois

    def _resolver_espaco(self, m: re.Match) -> str:
        antes, duplo, depois = m.group(1), m.group(2), m.group(3)
        # "HCO- 3" e afins não chegam aqui (o padrão só pega letras). Sigla seguida
        # de palavra comum ("CI- e") não é hifenização: fica como está.
        if antes.isupper() and len(antes) > 1 and not depois[0].isupper() and not duplo:
            return m.group(0)
        if (antes.lower(), depois.lower()) in INTOCAVEIS:
            return f"{antes}- {depois}"
        return antes + ("-" if self._manter_hifen(antes, depois, bool(duplo)) else "") + depois

    def texto(self, bruto: str | None) -> str:
        """Texto corrido, com parágrafos (linha em branco) preservados."""
        if not bruto:
            return ""
        t = bruto.replace("\r\n", "\n").replace("\r", "\n")
        # Hífen duplo repetido na virada de linha ("Henoch- -Schönlein").
        t = re.sub(r"- -(?=\S)", "-", t)
        # Ligadura separada bem na virada da linha: "fi -\nsiológico".
        t = re.sub(r"\b(\w*(?:fi|fl)) ([-\u00ad])(?=[ \t]*\n| )", r"\1\2", t)
        t = RE_QUEBRA.sub(self._resolver, t)
        paragrafos = []
        for paragrafo in re.split(r"\n[ \t]*\n+", t):
            linha = " ".join(parte.strip() for parte in paragrafo.split("\n") if parte.strip())
            linha = RE_QUEBRA_ESPACO.sub(self._resolver_espaco, linha)
            linha = linha.replace("\u00ad", "")
            linha = RE_LIGADURA.sub(r"\1", linha)
            linha = re.sub(r"[ \t]{2,}", " ", linha).strip()
            if linha:
                paragrafos.append(linha)
        return "\n\n".join(paragrafos)
