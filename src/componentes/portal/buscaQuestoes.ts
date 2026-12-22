/** As partes da busca do menu que levam às questões. */
const simples = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** "tep-2019:12", "TEP 2019 12" ou "tep 2019 questão 12" viram o endereço da questão, quando ela existe. */
export function questaoPeloEndereco(texto: string, existe: (id: string) => boolean): string | null {
  const partes = /^(.*?)[\s:,·-]+(?:(?:questao|q|n[ºo°]?|numero)\.?\s*)?(\d{1,3})$/.exec(simples(texto));
  if (!partes) return null;
  const id = partes[1].replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + ":" + Number(partes[2]);
  return existe(id) ? id : null;
}

/** Os assuntos em que toda palavra digitada começa alguma palavra do nome; o nome mais curto (mais próximo) primeiro. */
export const acharAssuntos = <T extends { subtema: string; w: string[] }>(lista: T[], termos: string[], limite = 3): T[] =>
  lista.filter((a) => termos.every((t) => a.w.some((x) => x.startsWith(t))))
    .sort((a, b) => a.subtema.length - b.subtema.length || a.subtema.localeCompare(b.subtema, "pt-BR")).slice(0, limite);
