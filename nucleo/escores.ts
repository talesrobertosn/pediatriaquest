// Escores e regras em português, calculados pelo motor copiado do PedsCore (terceiros/pedscore-core).
// Aqui só há tradução e apresentação: nenhuma pontuação ou faixa é redefinida.

import { calculateTool } from "../terceiros/pedscore-core/src/calculators/registry.js";
import type { CalculationResult } from "../terceiros/pedscore-core/src/types.js";
import { AVISO_PADRAO, erro } from "./tipos.js";
import type { Entrada, Ferramenta, Opcao, Resultado, Valores } from "./tipos.js";

const origem = (idOriginal: string) => ({
  projeto: "sferurek/PedsCore",
  pasta: "terceiros/pedscore-core",
  licenca: "MIT",
  idOriginal
});

const escolha = (id: string, rotulo: string, opcoes: Array<[string, string, number?]>): Entrada => ({
  id,
  rotulo,
  tipo: "escolha",
  opcoes: opcoes.map(([oid, orotulo, pontos]): Opcao => (pontos === undefined ? { id: oid, rotulo: orotulo } : { id: oid, rotulo: orotulo, pontos }))
});

const simnao = (id: string, rotulo: string, ajuda?: string): Entrada => ({ id, rotulo, tipo: "simnao", ...(ajuda ? { ajuda } : {}) });

const faltando = (entradas: Entrada[], valores: Valores): Record<string, string> => {
  const erros: Record<string, string> = {};
  for (const e of entradas) {
    const v = valores[e.id];
    if (v === undefined || v === "" || (typeof v === "number" && !Number.isFinite(v))) erros[e.id] = "Preencha este campo.";
    else if (e.tipo === "numero") {
      if (typeof v !== "number") erros[e.id] = "Informe um número válido.";
      else if (e.inteiro && !Number.isInteger(v)) erros[e.id] = "Informe um número inteiro.";
      else if (e.min !== undefined && v < e.min) erros[e.id] = `Informe um valor de pelo menos ${e.min}.`;
      else if (e.max !== undefined && v > e.max) erros[e.id] = `Informe um valor de no máximo ${e.max}.`;
    }
  }
  return erros;
};

interface DefEscore {
  id: string;
  idOriginal: string;
  nome: string;
  grupo: string;
  publico: string;
  descricao: string;
  entradas: Entrada[];
  cuidado: string;
  /** Rótulo de cada faixa do motor original, pela identificação da faixa. */
  faixas: Record<string, string>;
}

/** Maior total possível, pela soma da maior pontuação de cada item (usado quando o motor não informa). */
const totalMaximo = (entradas: Entrada[]): number =>
  entradas.reduce((soma, e) => soma + Math.max(0, ...(e.opcoes ?? []).map((o) => o.pontos ?? 0)), 0);

const escore = (def: DefEscore): Ferramenta => {
  const maximo = totalMaximo(def.entradas);
  return {
  id: def.id,
  nome: def.nome,
  grupo: def.grupo,
  publico: def.publico,
  descricao: def.descricao,
  entradas: def.entradas,
  cuidado: def.cuidado,
  origem: origem(def.idOriginal),
  revisao: "pendente",
  calcular: (valores): Resultado => {
    const erros = faltando(def.entradas, valores);
    if (Object.keys(erros).length) return erro(erros);
    const r: CalculationResult = calculateTool(def.idOriginal, valores as Record<string, unknown>);
    if (typeof r.score !== "number") return erro({ geral: "Não foi possível calcular com estes valores." });
    const faixa = r.interpretation ? def.faixas[r.interpretation.id] : undefined;
    if (r.interpretation && !faixa) return erro({ geral: "Faixa sem tradução: " + r.interpretation.id });
    return {
      ok: true,
      erros: {},
      linhas: [{ rotulo: "Total", valor: String(r.score), unidade: "de " + (r.maxScore ?? maximo) }],
      ...(faixa ? { interpretacao: faixa } : {}),
      avisos: [AVISO_PADRAO]
    };
  }
  };
};

export const apgar = escore({
  id: "apgar",
  idOriginal: "apgar",
  nome: "Apgar",
  grupo: "Neonatologia",
  publico: "Recém-nascido nos primeiros minutos de vida",
  descricao: "Soma de cinco sinais, cada um de 0 a 2, no 1º e no 5º minuto.",
  entradas: [
    escolha("assessment_time", "Momento da avaliação", [["one_minute", "1º minuto"], ["five_minutes", "5º minuto"]]),
    escolha("heart_rate", "Frequência cardíaca", [["absent", "Ausente", 0], ["below_100", "Menor que 100 bpm", 1], ["at_least_100", "100 bpm ou mais", 2]]),
    escolha("respiratory_effort", "Respiração", [["absent", "Ausente", 0], ["slow_irregular", "Fraca, irregular ou gasping", 1], ["good_cry", "Regular, choro forte", 2]]),
    escolha("muscle_tone", "Tônus muscular", [["flaccid", "Flácido", 0], ["some_flexion", "Alguma flexão das extremidades", 1], ["active_motion", "Movimentos ativos, boa flexão", 2]]),
    escolha("reflex_irritability", "Irritabilidade reflexa", [["none", "Sem resposta", 0], ["grimace", "Careta ou resposta fraca", 1], ["vigorous_response", "Choro, tosse ou espirro", 2]]),
    escolha("color", "Cor", [["blue_pale", "Cianose ou palidez generalizada", 0], ["pink_body_blue_extremities", "Corpo róseo, extremidades cianóticas", 1], ["completely_pink", "Completamente róseo", 2]])
  ],
  cuidado: "O Apgar não define o início da reanimação nem diagnostica asfixia. A faixa descritiva só é mostrada para o 5º minuto.",
  faixas: {
    reassuring: "7 a 10 no 5º minuto: tranquilizador",
    moderately_abnormal: "4 a 6 no 5º minuto: moderadamente anormal",
    low: "0 a 3 no 5º minuto: baixo"
  }
});

const grau = (id: string, zero: string, um: string, dois: string): Array<[string, string, number]> => [
  [id + "_0", zero, 0],
  [id + "_1", um, 1],
  [id + "_2", dois, 2]
];

export const silvermanAndersen = escore({
  id: "silverman-andersen",
  idOriginal: "silverman_andersen",
  nome: "Silverman-Andersen",
  grupo: "Neonatologia",
  publico: "Recém-nascido com desconforto respiratório",
  descricao: "Boletim de cinco sinais de desconforto respiratório, cada um de 0 a 2. Quanto maior, pior.",
  entradas: [
    escolha("thoracoabdominal_movement", "Movimento toracoabdominal", grau("thoracoabdominal_movement", "Sincronizado", "Declínio inspiratório do tórax", "Balancim")),
    escolha("intercostal_retractions", "Tiragem intercostal", grau("intercostal_retractions", "Ausente", "Discreta", "Acentuada")),
    escolha("xiphoid_retraction", "Retração xifoide", grau("xiphoid_retraction", "Ausente", "Discreta", "Acentuada")),
    escolha("nasal_flaring", "Batimento de asa de nariz", grau("nasal_flaring", "Ausente", "Discreto", "Acentuado")),
    escolha("expiratory_grunt", "Gemido expiratório", grau("expiratory_grunt", "Ausente", "Audível com estetoscópio", "Audível sem estetoscópio"))
  ],
  cuidado: "As faixas de gravidade variam entre referências e ainda dependem da revisão da pediatra.",
  faixas: { mild: "0 a 3: leve", moderate: "4 a 6: moderado", severe: "7 a 10: grave" }
});

export const westley = escore({
  id: "westley",
  idOriginal: "westley_croup",
  nome: "Westley (crupe)",
  grupo: "Pronto-socorro",
  publico: "Criança com crupe",
  descricao: "Escore de gravidade do crupe, de 0 a 17.",
  entradas: [
    escolha("level_of_consciousness", "Nível de consciência", [["normal", "Normal", 0], ["disoriented", "Desorientado", 5]]),
    escolha("cyanosis", "Cianose", [["absent", "Ausente", 0], ["with_agitation", "Com agitação", 4], ["at_rest", "Em repouso", 5]]),
    escolha("stridor", "Estridor", [["absent", "Ausente", 0], ["with_agitation", "Com agitação", 1], ["at_rest", "Em repouso", 2]]),
    escolha("air_entry", "Entrada de ar", [["normal", "Normal", 0], ["decreased", "Diminuída", 1], ["markedly_decreased", "Muito diminuída", 2]]),
    escolha("retractions", "Tiragem", [["none", "Ausente", 0], ["mild", "Leve", 1], ["moderate", "Moderada", 2], ["severe", "Grave", 3]])
  ],
  cuidado: "O escore descreve a gravidade. A conduta segue o protocolo do serviço.",
  faixas: {
    mild: "0 a 2: leve",
    moderate: "3 a 7: moderado",
    severe: "8 a 11: grave",
    impending_respiratory_failure: "12 a 17: insuficiência respiratória iminente"
  }
});

// PECARN: regra de decisão no traumatismo craniano.

const elegibilidade: Entrada[] = [
  { id: "age_months", rotulo: "Idade", tipo: "numero", unidade: "meses", min: 0, max: 215, inteiro: true },
  { id: "initial_gcs", rotulo: "Glasgow inicial", tipo: "numero", min: 3, max: 15, inteiro: true },
  simnao("blunt_head_trauma", "Trauma craniano fechado"),
  simnao("presentation_within_24h", "Atendimento nas primeiras 24 horas"),
  simnao("trivial_mechanism_only", "Mecanismo trivial, sem outros sinais ou sintomas"),
  simnao("penetrating_trauma", "Trauma penetrante"),
  simnao("known_brain_tumor", "Tumor cerebral conhecido"),
  simnao("preexisting_neurologic_disorder_complicating_assessment", "Doença neurológica prévia que dificulta a avaliação"),
  simnao("prior_neuroimaging_before_transfer", "Neuroimagem feita antes da transferência"),
  simnao("ventricular_shunt", "Derivação ventricular"),
  simnao("bleeding_disorder", "Distúrbio de coagulação")
];

const classificacaoPecarn = (texto: string): string | null => {
  if (texto.includes("higher-risk")) return "Há critério de maior risco pela regra PECARN.";
  if (texto.includes("intermediate")) return "Há critério intermediário pela regra PECARN.";
  if (texto.includes("no rule predictors")) return "Nenhum preditor da regra PECARN presente.";
  return null;
};

const pecarn = (id: string, idOriginal: string, nome: string, publico: string, preditores: Entrada[], foraDaRegra: string): Ferramenta => {
  const entradas = [...elegibilidade, ...preditores];
  const rotulos = new Map(preditores.map((p) => [p.id, p.rotulo]));
  return {
    id,
    nome,
    grupo: "Pronto-socorro",
    publico,
    descricao: "Regra de decisão para identificar crianças com risco muito baixo de lesão intracraniana clinicamente importante após trauma craniano.",
    entradas,
    cuidado: "A regra mostra os critérios presentes. A decisão de tomografia ou observação é do médico e segue o protocolo do serviço.",
    origem: origem(idOriginal),
    revisao: "pendente",
    calcular: (valores): Resultado => {
      const erros = faltando(entradas, valores);
      if (Object.keys(erros).length) return erro(erros);
      const r = calculateTool(idOriginal, valores as Record<string, unknown>);
      if (!r.classification) {
        const motivo = r.warnings[0]?.id;
        return erro({
          geral: motivo === "pecarn_outside_validated_population" ? foraDaRegra : "Revise a idade e o Glasgow antes de aplicar a regra."
        });
      }
      const texto = classificacaoPecarn(r.classification.en);
      if (!texto) return erro({ geral: "Classificação sem tradução." });
      const criterios = r.trace.filter((t) => t.value === true && rotulos.has(t.inputId)).map((t) => rotulos.get(t.inputId) as string);
      return { ok: true, erros: {}, linhas: [], interpretacao: texto, criterios, avisos: [AVISO_PADRAO] };
    }
  };
};

export const pecarnMenor2 = pecarn(
  "pecarn-menor-2",
  "pecarn_tbi_under_2",
  "PECARN no trauma craniano: menores de 2 anos",
  "Criança menor de 2 anos com trauma craniano",
  [
    simnao("altered_mental_status_or_gcs_less_than_15", "Alteração do estado mental ou Glasgow menor que 15"),
    simnao("palpable_skull_fracture", "Fratura de crânio palpável"),
    simnao("non_frontal_scalp_hematoma", "Hematoma de couro cabeludo não frontal"),
    simnao("loss_of_consciousness_5_seconds_or_more", "Perda de consciência de 5 segundos ou mais"),
    simnao("severe_mechanism", "Mecanismo grave", "Menores de 2 anos: queda acima de 0,9 m ou outro critério publicado."),
    simnao("abnormal_behavior_per_parent", "Comportamento anormal segundo os pais")
  ],
  "Fora da população da regra: ela vale para menores de 24 meses, com trauma fechado não trivial, atendidos em até 24 horas, com Glasgow 14 ou 15 e sem os critérios de exclusão."
);

export const pecarn2ouMais = pecarn(
  "pecarn-2-ou-mais",
  "pecarn_tbi_2_or_more",
  "PECARN no trauma craniano: 2 anos ou mais",
  "Criança de 2 anos ou mais com trauma craniano",
  [
    simnao("altered_mental_status_or_gcs_less_than_15", "Alteração do estado mental ou Glasgow menor que 15"),
    simnao("signs_of_basilar_skull_fracture", "Sinais de fratura de base de crânio"),
    simnao("history_of_loss_of_consciousness", "Perda de consciência"),
    simnao("history_of_vomiting", "Vômitos"),
    simnao("severe_mechanism", "Mecanismo grave", "2 anos ou mais: queda acima de 1,5 m ou outro critério publicado."),
    simnao("severe_headache", "Cefaleia intensa")
  ],
  "Fora da população da regra: ela vale de 24 meses até menos de 18 anos, com trauma fechado não trivial, atendimento em até 24 horas, Glasgow 14 ou 15 e sem os critérios de exclusão."
);

export const escores: Ferramenta[] = [apgar, silvermanAndersen, westley, pecarnMenor2, pecarn2ouMais];
