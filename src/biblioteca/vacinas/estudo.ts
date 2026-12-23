import type { Calendario, Dose, Vacina } from "../../../scripts/vacinas/formato.mjs";
import { inicioEmMeses } from "./idade";

export const fontes = ["pni","sbp","sbim"];
export const sigla = (id: string) => id === "sbim" ? "SBIm" : id === "tratado" ? "Tratado" : id.toUpperCase();
export type Escolha = { v: Vacina; d: Dose };
export type Registro = Escolha & { chave: string };

export function idadesDeEstudo(c: Calendario) {
  return c.idades.filter(i => inicioEmMeses(i) !== undefined || i === "Adolescente");
}

export function registros(c: Calendario, idade: string, fonte?: string): Registro[] {
  return c.vacinas.flatMap(v => v.doses.flatMap((d, i) =>
    d.idade === idade && (!fonte || d.porFonte[fonte]) ? [{v,d,chave:v.id + ":" + i}] : []));
}

// Compara só as linhas do calendário. Uma menção pode ser condicional.
export function caderneta(c: Calendario, idade: string, fonte: string, feitas: ReadonlySet<string>) {
  const idades = idadesDeEstudo(c);
  const linhas = idades.slice(0, idades.indexOf(idade) + 1).flatMap(i => registros(c, i, fonte));
  return { linhas, faltam: linhas.filter(r => !feitas.has(r.chave)) };
}

export function divergem(d: Dose) {
  return d.diverge && new Set(fontes.map(f => d.porFonte[f]).filter(Boolean)).size > 1;
}

// Alinha palavras em ordem, inclusive quando há uma inserção no meio da frase.
export function diferencas(d: Dose, fonte: string) {
  const texto = d.porFonte[fonte] || "";
  const partes = texto.split(/(\s+)/);
  const palavras = partes.filter((_,i) => i%2 === 0);
  const comuns = new Set(palavras.keys());
  if (divergem(d) && fontes.includes(fonte)) {
    for (const f of fontes) {
      if (!d.porFonte[f] || f === fonte) continue;
      const outras = d.porFonte[f]!.split(/\s+/);
      const n = palavras.length, m = outras.length;
      const tabela = Array.from({length:n+1}, () => new Uint16Array(m+1));
      const igual = (i:number,j:number) => palavras[i].toLowerCase() === outras[j].toLowerCase();
      for (let i=n-1;i>=0;i--) for (let j=m-1;j>=0;j--) {
        tabela[i][j] = igual(i,j) ? 1+tabela[i+1][j+1] : Math.max(tabela[i+1][j],tabela[i][j+1]);
      }
      let j = 0;
      for (let i=0;i<n;i++) {
        while (j<m && !igual(i,j) && tabela[i][j+1]>tabela[i+1][j]) j++;
        if (j<m && igual(i,j)) j++;
        else comuns.delete(i);
      }
    }
  }
  return partes.map((valor,i) => ({valor, destaque:i%2 === 0 && !comuns.has(i/2)}));
}
