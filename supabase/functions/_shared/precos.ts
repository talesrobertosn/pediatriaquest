// Fonte única da página e das funções. OrtoQuestões 1bc8b568e, tabela pública vigente.
export const PRECOS = {
  mensal: {meses: 1, centavos: 7980},
  semestral: {meses: 6, centavos: 41880},
  anual: {meses: 12, centavos: 71760},
} as const
export type IdPlano = keyof typeof PRECOS
export const precoMensal = (plano: IdPlano) => PRECOS[plano].centavos / PRECOS[plano].meses
