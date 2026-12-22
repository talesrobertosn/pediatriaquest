// Conta de dose por peso, igual para intubação e para sedação e analgesia.
// Só linhas "padrao" entram na conta. As "alternativas" aparecem como texto, em outras fontes.

import { drogas } from "./drogas.js";
import { citarCurto, f } from "./livros.js";
import type { Fonte } from "./livros.js";
import { numero } from "./tipos.js";
import type { Entrada, Item, Valores } from "./tipos.js";
import { escreverFaixa } from "./validar.js";

export interface LinhaDose {
  situacao: "padrao" | "alternativa";
  /** mg/kg, mcg/kg, mg/kg/h...; só mg ou mcg quando a dose é fixa. */
  unidade: string;
  min?: number;
  max?: number;
  /** Dose fixa, que não depende do peso. */
  fixa?: [number, number];
  via: string;
  /** Máximo por dose, na unidade de massa da linha. */
  teto?: number;
  condicao?: string;
  inicio?: string;
  duracao?: string;
  obs?: string;
  fonte: Fonte;
}
export interface Apresentacao { texto: string; concentracao: number; unidade: string; fonte: Fonte }
export interface Texto { texto: string; fonte: Fonte }
export interface Droga {
  id: string;
  nome: string;
  classe: string;
  intubacao: LinhaDose[];
  sedacao: LinhaDose[];
  infusao: LinhaDose[];
  apresentacoes: Apresentacao[];
  indicacoes: Texto[];
  cuidados: Texto[];
}
export interface AnestesicoLocal {
  id: string;
  nome: string;
  /** mg/kg sem e com adrenalina. */
  sem: number;
  com: number;
  duracao?: string;
  fonte: Fonte;
  concentracoes: Array<{ rotulo: string; mgPorMl: number; fonte: Fonte }>;
}

export type Uso = "intubacao" | "sedacao";
export interface Crianca { peso: number; meses: number }

export const droga = (id: string): Droga => {
  const d = drogas.find((x) => x.id === id);
  if (!d) throw new Error("Droga não encontrada: " + id);
  return d;
};

export interface Dose { min: number; max: number; unidade: string; comTeto: boolean }

export const calcularDose = (l: LinhaDose, peso: number): Dose => {
  const unidade = l.unidade.split("/")[0] as string;
  if (l.fixa) return { min: l.fixa[0], max: l.fixa[1], unidade, comTeto: false };
  if (l.min === undefined || l.max === undefined) throw new Error("Linha sem dose.");
  const teto = l.teto ?? Infinity;
  return { min: Math.min(l.min * peso, teto), max: Math.min(l.max * peso, teto), unidade, comTeto: l.max * peso > teto };
};

export const escreverDose = (d: Dose): string => `${escreverFaixa(d.min, d.max)} ${d.unidade}`;

/** Volume da dose. Nunca converte mg em mcg: as unidades precisam ser as mesmas. */
export const escreverVolume = (d: Dose, a: Apresentacao): string => {
  if (a.unidade !== d.unidade + "/mL") throw new Error(`Unidades diferentes: ${d.unidade} e ${a.unidade}.`);
  return `${escreverFaixa(d.min / a.concentracao, d.max / a.concentracao)} mL`;
};

export interface LinhaEscolhida extends LinhaDose { nota?: string }

const padroes = (d: Droga, uso: Uso): LinhaDose[] => d[uso].filter((l) => l.situacao === "padrao");

/** Escolhe as linhas que valem para o peso e a idade. As decisões de limite estão em PENDENCIAS-CLINICAS.md. */
export const linhasPara = (id: string, uso: Uso, { peso, meses }: Crianca): LinhaEscolhida[] => {
  const d = droga(id);
  const linhas = padroes(d, uso);
  const [primeira, segunda] = linhas;
  if (uso === "intubacao") {
    if (id === "succinilcolina") return [peso < 10 ? primeira! : segunda!];
    if (id === "etomidato")
      return [{ ...primeira!, teto: 20, nota: "O máximo de 20 mg vem do apêndice da USP (p. 1563) e foi aplicado também a esta dose, do capítulo 4." }];
    return linhas;
  }
  if (id === "morfina") {
    if (meses < 6) return [segunda!];
    if (peso < 50) return [primeira!];
    return [{ ...d.sedacao.find((l) => l.fixa)!, nota: "A partir de 50 kg, vale a dose fixa do Tratado." }];
  }
  if (id === "fentanil" && peso > 50) return [{ ...d.sedacao.find((l) => l.fixa)!, nota: "Acima de 50 kg, vale a dose fixa do Tratado." }];
  if (id === "naloxona") return [peso <= 20 ? primeira! : segunda!];
  if (id === "tramadol")
    return [
      { ...primeira!, via: "VO", teto: 100, nota: "O máximo de 100 mg por dose, por via oral, vem do apêndice da USP (p. 1587)." },
      { ...primeira!, via: "IV, SC ou IM" }
    ];
  return linhas;
};

export const descreverLinha = (l: LinhaDose): string => {
  const massa = l.unidade.split("/")[0];
  const [a, b] = l.fixa ?? [l.min!, l.max!];
  const dose = (a === b ? numero(a, 3) : `${numero(a, 3)} a ${numero(b, 3)}`) + " " + l.unidade;
  const partes = [`${dose}, ${l.via}`];
  if (l.condicao) partes.push(l.condicao);
  if (l.teto !== undefined) partes.push(`máximo ${numero(l.teto, 3)} ${massa} por dose`);
  if (l.obs) partes.push(l.obs);
  return `${partes.join("; ")}. ${citarCurto(l.fonte)}.`;
};

const injetavel = (via: string): boolean => /\b(IV|IM)\b/.test(via);

export const montarItem = (d: Droga, l: LinhaEscolhida, peso: number, ampola?: Apresentacao): Item => {
  const dose = calcularDose(l, peso);
  const notas: string[] = [];
  notas.push(l.fixa ? `Dose fixa. Via: ${l.via}.` : `${escreverRegra(l)}. Via: ${l.via}.`);
  if (l.condicao && !l.fixa) notas.push(`Condição da dose: ${l.condicao}.`);
  if (dose.comTeto) notas.push(`Máximo de ${numero(l.teto!, 3)} ${dose.unidade} por dose aplicado.`);
  else if (l.teto === undefined && !l.fixa) notas.push(`O livro não traz um máximo por dose, em ${dose.unidade}, nesta linha.`);
  if (l.nota) notas.push(l.nota);
  if (l.inicio) notas.push(`Início: ${l.inicio}.`);
  if (l.duracao) notas.push(`Duração: ${l.duracao}.`);
  if (l.obs) notas.push(l.obs[0]!.toUpperCase() + l.obs.slice(1) + ".");
  const mostraVolume = ampola !== undefined && injetavel(l.via);
  if (mostraVolume) notas.push(`Volume para ${ampola.texto} (${citarCurto(ampola.fonte)}).`);
  return {
    nome: d.nome,
    valor: escreverDose(dose),
    ...(mostraVolume ? { volume: escreverVolume(dose, ampola) } : {}),
    fonte: citarCurto(l.fonte),
    notas,
    alertas: d.cuidados.map((c) => `${c.texto}. ${citarCurto(c.fonte)}.`),
    outras: []
  };
};

const escreverRegra = (l: LinhaDose): string =>
  `${l.min === l.max ? numero(l.min!, 3) : `${numero(l.min!, 3)} a ${numero(l.max!, 3)}`} ${l.unidade}`;

export const outrasFontes = (d: Droga, uso: Uso): string[] => [
  ...d.indicacoes.map((i) => `Indicação: ${i.texto}. ${citarCurto(i.fonte)}.`),
  ...d[uso].filter((l) => l.situacao === "alternativa").map(descreverLinha)
];

export const semDose = (d: Droga, motivo: string, fonte: Fonte, uso: Uso): Item => ({
  nome: d.nome, fonte: citarCurto(fonte), notas: [], alertas: [motivo], outras: outrasFontes(d, uso).filter((t) => t.startsWith("Indicação"))
});

/** Campo opcional de ampola. Sem escolha, a tela mostra só mg ou mcg. */
export const campoAmpola = (id: string, visivel: (v: Valores) => boolean): Entrada => {
  const d = droga(id);
  return {
    id: "ampola-" + id,
    rotulo: `Ampola de ${d.nome.toLowerCase()}`,
    tipo: "escolha",
    opcional: true,
    ajuda: "Escolha a ampola que está em mãos para ver o volume em mL.",
    opcoes: d.apresentacoes.map((a, i) => ({ id: "a" + i, rotulo: `${a.texto} (${numero(a.concentracao)} ${a.unidade})` })),
    visivel
  };
};

export const ampolaEscolhida = (id: string, valores: Valores): Apresentacao | undefined => {
  const v = valores["ampola-" + id];
  return typeof v === "string" ? droga(id).apresentacoes[Number(v.slice(1))] : undefined;
};

export const campoPeso: Entrada = { id: "peso", rotulo: "Peso", tipo: "numero", unidade: "kg", min: 1, max: 100 };

/** Idade em anos completos. Os meses só são pedidos até o ano indicado, onde mudam a resposta. */
export const camposIdade = (mesesAte: number): Entrada[] => [
  { id: "anos", rotulo: "Idade", tipo: "numero", unidade: "anos completos", min: 0, max: 18, inteiro: true },
  { id: "meses", rotulo: "Meses, além dos anos completos", tipo: "numero", min: 0, max: 11, inteiro: true,
    visivel: (v) => typeof v.anos === "number" && v.anos <= mesesAte }
];

export const idadeEmMeses = (valores: Valores, mesesAte: number): number => {
  const anos = valores.anos as number;
  return anos * 12 + (anos <= mesesAte ? (valores.meses as number) : 0);
};

/** Contraindicações que tiram a dose da tela, com a fonte. */
export const BLOQUEIOS = {
  cetaminaMenor3Meses: { texto: "Contraindicada em menores de 3 meses. Dose não calculada.", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1173) },
  etomidatoSepse: { texto: "Contraindicado de rotina na suspeita de sepse ou choque séptico. Dose não calculada.", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 113) },
  propofolAlergia: { texto: "Não administrar em pessoas alérgicas a ovo e soja. Dose não calculada.", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 112) },
  tiopentalPorfiria: { texto: "Contraindicado na porfiria. Dose não calculada.", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 108) },
  tramadolConvulsao: { texto: "Contraindicado em convulsivos. Dose não calculada.", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1171) },
  flumazenilEpilepsia: { texto: "Não usar se o benzodiazepínico foi dado para controlar o mal epiléptico. Dose não calculada.", fonte: f("usp", "cap. 18, Intoxicações exógenas", 346) },
  cetorolacoMenor6Meses: { texto: "O livro traz o uso a partir de 6 meses. Dose não calculada.", fonte: f("soperj", "cap. 6, Sedação e analgesia", 72) }
} as const;

export const AVISO_CETAMINA =
  "Hipertensão intracraniana: os livros discordam. O Tratado 2025 contraindica (v. 2, p. 1173). A SOPERJ 2023 diz que a cetamina não aumenta a pressão intracraniana (p. 74) e que não há mais restrição no trauma craniano grave (p. 547). A USP 2023 relata uso seguro, mas prefere outras drogas (p. 113 e 1485).";
