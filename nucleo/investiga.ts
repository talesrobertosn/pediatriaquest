export type Fonte = {
  obra: string;
  edicao?: string;
  volume?: string;
  pagina?: string | number;
  url?: string;
  secao?: string;
  capitulo?: string;
  parte?: string;
};
type Nota = { texto: string; fonte: Fonte };
export const pesos = { marca: 5, comum: 3, possivel: 1, contra: -4 };
export type Achado = { id: string; peso: keyof typeof pesos; porque: string; fonte: Fonte };
export type Doenca = {
  id: string;
  nome: string;
  grupo: string;
  gravidade: "emergencia" | "urgencia" | "ambulatorio";
  naoPerder: boolean;
  idades: Record<string, number>;
  fonteIdade: Fonte;
  achados: Achado[];
  exigeUmDe?: string[];
  alarmes: Nota[];
  comoConfirmar: Nota[];
  naoConfundir: { doenca: string; diferenca: string; fonte: Fonte }[];
  primeiroPasso: Nota;
  pegadinhaDeProva?: Nota;
  divergencias?: { texto: string; fontes: Fonte[] }[];
  resumo?: string;
  trechoResumo?: string;
  questoes?: string[];
};
export type Caso = { marcados: string[]; esperado: string };
export type Grupo = { id: string; nome: string; itens: { id: string; rotulo: string }[] };
export type Motivo = { id: string; pontos: number; porque: string; fonte: Fonte };
export type Hipotese = {
  doenca: Doenca;
  pontos: number;
  faixa: string;
  somou: Motivo[];
  contra: Motivo[];
  faltam: Achado[];
};
const ordem = { emergencia: 0, urgencia: 1, ambulatorio: 2 };
const porNome = (a: string, b: string) => a.localeCompare(b, "pt-BR");

/** Pontua inclusive os casos curtos do conferidor. A barreira para exibição fica em investigar. */
export function classificar(
  banco: readonly Doenca[],
  marcados: readonly string[],
  negados: readonly string[] = [],
) {
  const sim = new Set(marcados),
    nao = new Set(negados);
  const hipoteses: Hipotese[] = [],
    alertas: Hipotese[] = [];
  for (const d of banco) {
    const idade = Object.keys(d.idades)
      .filter((i) => sim.has(i))
      .sort((a, b) => d.idades[b] - d.idades[a])[0];
    if ((idade && !d.idades[idade]) || (d.exigeUmDe?.length && !d.exigeUmDe.some((i) => sim.has(i)))) continue;
    const somou: Motivo[] = [],
      contra: Motivo[] = [],
      faltam: Achado[] = [];
    let saldo = 0,
      alerta = false;
    for (const a of d.achados) {
      const presente = sim.has(a.id);
      if (!presente && !nao.has(a.id)) {
        if (a.peso !== "contra") faltam.push(a);
        continue;
      }
      if (!presente && a.peso !== "marca") continue;
      const pontos = presente ? pesos[a.peso] : -2;
      saldo += pontos;
      if (pontos >= 3) alerta = true;
      (pontos > 0 ? somou : contra).push({ ...a, pontos });
    }
    const bonus = idade ? d.idades[idade] : 0;
    if (idade) somou.unshift({ id: idade, pontos: bonus, porque: "Faixa de idade", fonte: d.fonteIdade });
    const pontos = saldo + bonus;
    const h = {
      doenca: d,
      pontos,
      somou,
      contra,
      faltam,
      faixa: pontos >= 12 ? "combina muito" : pontos >= 6 ? "combina" : "pode ser",
    };
    if (saldo > 0) hipoteses.push(h);
    if (d.naoPerder && alerta) alertas.push(h);
  }
  const comparar = (a: Hipotese, b: Hipotese) =>
    b.pontos - a.pontos ||
    ordem[a.doenca.gravidade] - ordem[b.doenca.gravidade] ||
    porNome(a.doenca.nome, b.doenca.nome) ||
    porNome(a.doenca.id, b.doenca.id);
  return { hipoteses: hipoteses.sort(comparar), alertas: alertas.sort(comparar) };
}

export function investigar(
  banco: readonly Doenca[],
  marcados: readonly string[],
  negados: readonly string[] = [],
  ignorados: readonly string[] = [],
) {
  const respondidos = new Set([...marcados, ...negados]);
  const faltam = Math.max(0, 3 - respondidos.size);
  if (faltam) return { faltam, hipoteses: [] as Hipotese[], alertas: [] as Hipotese[], perguntas: [] as string[] };
  const resultado = classificar(banco, marcados, negados);
  ignorados.forEach((i) => respondidos.add(i));
  // Soma das diferenças absolutas de peso entre todos os pares do topo.
  const topo = resultado.hipoteses.slice(0, 5);
  const vetores = new Map<string, number[]>();
  topo.forEach(({ doenca }, j) =>
    doenca.achados.forEach((a) => {
      if (respondidos.has(a.id) || a.id.includes("ancestralidade")) return;
      const v = vetores.get(a.id) ?? Array(topo.length).fill(0);
      v[j] = pesos[a.peso];
      vetores.set(a.id, v);
    }),
  );
  const perguntas = [...vetores]
    .map(([id, v]) => ({
      id,
      separacao:
        v.length === 1 ? Math.abs(v[0]) : v.reduce((s, x) => s + v.reduce((t, y) => t + Math.abs(x - y), 0), 0),
    }))
    .filter((a) => a.separacao > 0)
    .sort((a, b) => b.separacao - a.separacao || porNome(a.id, b.id))
    .slice(0, 5)
    .map((a) => a.id);
  return { ...resultado, faltam, perguntas };
}
