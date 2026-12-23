import {
  classificar,
  investigar,
  type Doenca,
  type Grupo,
  type Fonte,
  type Caso,
} from "../../nucleo/investiga";
export const tipos = {
  maculopapular: "Maculopapular",
  difuso: "Difuso",
  vesicobolhoso: "Vesicobolhoso",
  purpurico: "Purpúrico",
  papular: "Papular",
  urticado: "Urticado",
  escamocrostoso: "Escamocrostoso",
};
export const origens = {
  virus: "Vírus",
  bacteria: "Bactéria",
  imune: "Imune",
  remedio: "Remédio",
  parasita: "Parasita",
  pele: "Pele",
};
export const gravidades = { urgencia: "Urgência", emergencia: "Emergência", ambulatorio: "Ambulatório" };
export const campos = {
  agente: "Agente",
  transmissao: "Transmissão",
  incubacao: "Incubação",
  contagio: "Contágio",
  isolamento: "Isolamento",
};
export const faixas = { febre: "Febre", exantema: "Exantema", contagio: "Contágio" };
export type Nota = { texto: string; fonte: Fonte; titulo?: string };
type Tempo = Partial<Record<keyof typeof faixas, [number, number] | null>> & {
  marcos?: { dia: number; texto: string }[];
  leitura?: string;
  fonte: Fonte;
};
export type Ficha = Doenca & {
  origem: keyof typeof origens;
  grupo: keyof typeof tipos;
  tambem?: string[];
  outrosNomes?: string[];
  frase?: string;
  tempo?: Tempo | null;
  corpo?: { passos: string[][]; poupa?: string[]; reforca?: string[]; leitura?: string; fonte: Fonte } | null;
  identidade?: Partial<Record<keyof typeof campos, Nota | null>>;
  quadro?: Nota[];
  conduta?: Nota[];
  complicacoes?: Nota[];
  contactantes?: Nota[];
  notificacao?: Nota;
  figuras?: { arquivo: string; legenda: string }[];
};
export type Banco = {
  grupos: (Grupo & { pergunta: string })[];
  doencas: Ficha[];
  casos: (Caso & { id: string; historia: string; explica: string; fonte: Fonte })[];
};
export const normal = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[- ]+/g, " ").trim();
export const encontrar = (ds: Ficha[], id: string) =>
  ds.find((d) => d.id === id || normal(d.nome) === normal(id));
export function opcoes(d: Ficha, ds: Ficha[]) {
  const nomes = new Map([[normal(d.nome), d.nome]]);
  const parecidas = (d.naoConfundir ?? []).map((n) => encontrar(ds, n.doenca)?.nome ?? n.doenca);
  for (const x of [
    ...parecidas.filter((x) => !/^[-a-z0-9]+$/.test(x)),
    ...ds.filter((o) => o.grupo === d.grupo).map((o) => o.nome),
    ...parecidas.map((n) => n.replaceAll("-", " ")),
  ]) {
    if (nomes.size === 4) break;
    if (normal(x) !== normal(d.id)) nomes.set(normal(x), x);
  }
  return [...nomes.values()];
}
export function limites(ds: Ficha[]) {
  const dias = [0];
  for (const { tempo: t } of ds)
    if (t)
      dias.push(
        ...(t.febre ?? []),
        ...(t.exantema ?? []),
        ...(t.contagio ?? []),
        ...(t.marcos?.map((m) => m.dia) ?? []),
      );
  return { min: Math.min(...dias), max: Math.max(...dias) };
}
// Doença de meses toca de marco em marco; a de dias, um dia por vez.
export function proximoDia(ds: Ficha[], e: { min: number; max: number }, dia: number) {
  if (e.max - e.min <= 30) return Math.min(dia + 1, e.max);
  const paradas = [e.max];
  for (const { tempo: t, corpo: c } of ds) {
    for (const m of t?.marcos ?? []) paradas.push(m.dia);
    for (const a of [t?.febre, t?.exantema, t?.contagio]) if (a) paradas.push(...a);
    c?.passos.forEach((_, i) => paradas.push(i));
  }
  return Math.min(...paradas.filter((p) => p > dia), e.max);
}
export function noDia(d: Ficha, dia: number) {
  const t = d.tempo,
    f = t?.febre,
    passos = d.corpo?.passos ?? [];
  // A fonte ordena passos, sem datar cada região. A animação é esquemática.
  const n = !t
    ? passos.length
    : dia < 0
      ? 0
      : dia >= limites([d]).max
        ? passos.length
        : Math.min(dia + 1, passos.length);
  return {
    febre: !!f && dia >= f[0] && dia <= f[1],
    marcos: t?.marcos?.filter((m) => m.dia === dia) ?? [],
    regioes: [...new Set(passos.slice(0, n).flat())],
  };
}
export function quadro(b: Banco, q: URLSearchParams) {
  const ids = b.grupos.flatMap((g) => g.itens.map((i) => i.id)),
    idades = b.grupos[0].itens.map((i) => i.id);
  const lidos = new Set(q.get("achados")?.split(","));
  const idade = idades.find((i) => lidos.has(i));
  return ids.filter((i) => lidos.has(i) && (!idades.includes(i) || i === idade));
}
export function endereco(q: URLSearchParams, id = "", mudancas: Record<string, string> = {}) {
  const p = new URLSearchParams(q);
  for (const [k, v] of Object.entries(mudancas))
    if (v) p.set(k, v);
    else p.delete(k);
  return "#/exantemas" + (id ? "/" + encodeURIComponent(id) : "") + (p.size ? "?" + p : "");
}
export function resultado(ds: Ficha[], sim: string[]) {
  const aptas = ds
    .map((d) => (d.fonteIdade ? d : { ...d, idades: {} }))
    .filter((d) => !d.exigeUmDe?.length || d.exigeUmDe.some((i) => sim.includes(i)));
  const r = investigar(aptas, sim);
  return r.faltam ? { ...classificar(aptas, sim), perguntas: r.perguntas } : r;
}
