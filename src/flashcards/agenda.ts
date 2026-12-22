import {dominada,proximoRegistro,type RegistroQuestao} from "../estado/revisao";
import {chaveDoDia} from "../util/dia";

/**
 * Agendamento dos cartões: a mesma escada de revisão do Orto Questões e das questões do Ped (src/estado/revisao.ts).
 * O Orto usava três respostas nos flashcards (Errei, Hesitei, Sabia). A escada tem quatro saídas, e aqui cada botão
 * no estilo Anki fica com uma:
 *   De novo  errou, volta hoje e recomeça a escada
 *   Difícil  1, 3, 7 e 14 dias
 *   Bom      3, 7, 21 e 45 dias
 *   Fácil    10, 30, 90 e 180 dias
 * Depois de quatro degraus acertados, o acerto seguinte tira o cartão da fila (dominado), como nas questões.
 */
export type Nota = "denovo" | "dificil" | "bom" | "facil";
export const NOTAS: { id: Nota; nome: string }[] = [
  { id: "denovo", nome: "De novo" }, { id: "dificil", nome: "Difícil" }, { id: "bom", nome: "Bom" }, { id: "facil", nome: "Fácil" },
];
const CONFIANCA = { denovo: "chute", dificil: "chute", bom: "duvida", facil: "seguro" } as const;

/** O registro das questões sem o histórico (pesaria demais com milhares de cartões), mais as datas dos limites diários. */
export type Registro = {
  c: boolean; q: number; sequencia: number; confianca: "seguro" | "duvida" | "chute"; proximaRevisao: number | null;
  tentativas: number; acertos: number; erros: number;
  /** Primeira resposta: conta no limite de novos daquele dia. */
  primeiraEm: number;
  /** Última resposta dada quando o cartão estava em revisão: conta no limite de revisões daquele dia. */
  revisadoEm?: number;
};

export function responder(anterior: Registro | undefined, nota: Nota, agora = Date.now()): Registro {
  const r = proximoRegistro(anterior as RegistroQuestao | undefined, nota !== "denovo", agora, CONFIANCA[nota]);
  const revisadoEm = anterior?.c ? agora : anterior?.revisadoEm;
  return {
    c: nota !== "denovo", q: agora, sequencia: r.sequencia!, confianca: r.confianca!, proximaRevisao: r.proximaRevisao!,
    tentativas: r.tentativas!, acertos: r.acertos!, erros: r.erros!, primeiraEm: anterior?.primeiraEm ?? agora,
    ...(revisadoEm !== undefined ? { revisadoEm } : {}),
  };
}

/** O que cada botão faz com o cartão, calculado pela mesma conta que grava a resposta. */
export function prazo(anterior: Registro | undefined, nota: Nota, agora = Date.now()): string {
  if (nota === "denovo") return "hoje";
  const { proximaRevisao } = responder(anterior, nota, agora);
  if (proximaRevisao === null) return "sai da fila";
  const dias = Math.round((proximaRevisao - agora) / 86400000);
  return dias === 1 ? "1 dia" : dias + " dias";
}

export type Situacao = "novo" | "aprender" | "revisar" | "espera" | "dominado";
/** A revisão vale a partir do começo do dia marcado, como no Anki, e não da hora exata da última resposta. */
export function situacao(r: Registro | undefined, agora = Date.now()): Situacao {
  if (!r) return "novo";
  if (!r.c) return "aprender";
  if (dominada(r) || r.proximaRevisao === null) return "dominado";
  return chaveDoDia(r.proximaRevisao) <= chaveDoDia(agora) ? "revisar" : "espera";
}
