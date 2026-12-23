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

export function rodada(c: Calendario, fonte: string, inicio: string) {
  const idades = idadesDeEstudo(c);
  const pos = Math.max(0, idades.indexOf(inicio));
  return [...idades.slice(pos), ...idades.slice(0,pos)].flatMap(idade => {
    const doses = registros(c, idade, fonte);
    if (!doses.length || doses.some(r => !r.d.paginas?.[fonte])) return [];
    return [{idade, doses}];
  }).slice(0,5);
}
