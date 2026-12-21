/** Apoio educacional: compara dados revisados com critérios publicados, sem escolher tratamento. */
export const FONTE_RD = { titulo: 'AAOS/ASSH · Management of Distal Radius Fractures (2020)',
  url: 'https://www.aaos.org/globalassets/quality-and-practice-resources/distal-radius/drfcpg.pdf#page=22', paginas: '22–23', versao: 'aaos-assh-2020-v1' } as const

export interface DadosCondutaRD {
  idade?: number
  demanda?: 'baixa' | 'moderada' | 'alta'
  aguda?: boolean
  aposReducao?: boolean
  contextoComplexo?: boolean
  revisados: boolean
  /** Encurtamento RELATIVO documentado, não altura radial absoluta nem variância ulnar. */
  encurtamentoRadialMm?: number
  referenciaEncurtamento?: 'contralateral' | 'documentada'
  /** Positivo dorsal, negativo volar. Somente perfil adequado e revisado. */
  tiltDorsalGraus?: number
  degrauArticularMm?: number
  deslocamentoArticularMm?: number
  apDisponivel: boolean
  perfilDisponivel: boolean
  calibracaoConfirmada: boolean
}
export interface CriterioRD { id: string; rotulo: string; limite: number; unidade: string; valor?: number; excedido?: boolean }
export interface DiscussaoRD {
  estado: 'incompleto' | 'fora-do-escopo' | 'individualizar' | 'discutir-fixacao' | 'discutir-conservador'
  titulo: string
  explicacao: string
  pendencias: string[]
  criterios: CriterioRD[]
  fonte: typeof FONTE_RD
}
const finito = (v?: number): v is number => typeof v === 'number' && Number.isFinite(v)

export function discutirCondutaRD(d: DadosCondutaRD): DiscussaoRD {
  const pendencias: string[] = []
  const enc = d.apDisponivel && d.calibracaoConfirmada && d.referenciaEncurtamento && finito(d.encurtamentoRadialMm) && d.encurtamentoRadialMm >= 0 ? d.encurtamentoRadialMm : undefined
  const tilt = d.perfilDisponivel && finito(d.tiltDorsalGraus) && Math.abs(d.tiltDorsalGraus) <= 90 ? d.tiltDorsalGraus : undefined
  const deg = d.apDisponivel && d.calibracaoConfirmada && finito(d.degrauArticularMm) && d.degrauArticularMm >= 0 ? d.degrauArticularMm : undefined
  const deslocamento = d.apDisponivel && d.calibracaoConfirmada && finito(d.deslocamentoArticularMm) && d.deslocamentoArticularMm >= 0 ? d.deslocamentoArticularMm : undefined
  const articular = deg !== undefined && deslocamento !== undefined ? Math.max(deg, deslocamento) :
    deg !== undefined && deg > 2 ? deg : deslocamento !== undefined && deslocamento > 2 ? deslocamento : undefined
  const elegivel = finito(d.idade) && d.idade >= 18 && d.idade < 65 && !!d.demanda && d.aguda === true &&
    d.aposReducao === true && d.contextoComplexo === false && d.revisados
  const criterios: CriterioRD[] = [
    { id: 'encurtamento', rotulo: 'Encurtamento radial relativo', limite: 3, unidade: 'mm', valor: enc },
    { id: 'tilt', rotulo: 'Inclinação dorsal', limite: 10, unidade: '°', valor: tilt },
    { id: 'degrau', rotulo: 'Maior degrau ou deslocamento articular', limite: 2, unidade: 'mm', valor: articular },
  ].map((c) => ({ ...c, excedido: elegivel && finito(c.valor) ? c.valor > c.limite : undefined }))
  const saida = (estado: DiscussaoRD['estado'], titulo: string, explicacao: string): DiscussaoRD => ({ estado, titulo, explicacao, pendencias, criterios, fonte: FONTE_RD })
  if (!finito(d.idade) || d.idade < 0 || d.idade > 120) pendencias.push('Informar uma idade válida.')
  if (d.aguda === undefined) pendencias.push('Confirmar se é uma fratura aguda.')
  if (!d.demanda) pendencias.push('Informar a demanda funcional.')
  if (d.contextoComplexo === undefined) pendencias.push('Conferir lesões associadas e padrões complexos.')
  if (!d.revisados) pendencias.push('Revisar as medidas e os dados clínicos antes de comparar os critérios.')
  if (finito(d.idade) && d.idade < 18 || d.aguda === false) return saida('fora-do-escopo', 'Esta regra não se aplica a este contexto', 'Os critérios selecionados são para fraturas agudas do rádio distal em adultos; não abrangem crianças ou consolidação viciosa.')
  if (d.contextoComplexo === true) return saida('individualizar', 'O padrão e as lesões associadas exigem avaliação própria', 'Fratura exposta, fratura-luxação, cisalhamento desviado ou complicação neurovascular não podem ser resolvidos por esta comparação simplificada. Green, 7ª ed., cap. 15, p. 527.')
  if (d.aposReducao !== true) pendencias.push('Esta comparação usa o alinhamento AP/PA e perfil após a redução; não aplicar os limites ao RX inicial.')
  if (!d.apDisponivel) pendencias.push('Falta a incidência AP/PA adequada.')
  if (!d.perfilDisponivel) pendencias.push('Falta o perfil adequado.')
  if (!d.calibracaoConfirmada) pendencias.push('Confirmar a escala para os critérios em milímetros.')
  if (enc === undefined) pendencias.push('Informar o encurtamento relativo e sua referência; altura absoluta e variância ulnar não o substituem.')
  if (tilt === undefined) pendencias.push('Conferir a inclinação dorsal/volar no perfil.')
  if (deg === undefined || deslocamento === undefined) pendencias.push('Conferir degrau e deslocamento articular; ausência de medida não vale como zero.')
  const contexto = finito(d.idade) && d.idade >= 18 && d.idade <= 120 && !!d.demanda && d.aguda === true && d.aposReducao === true && d.contextoComplexo === false && d.revisados
  if (!contexto) return saida('incompleto', 'Complete os dados para discutir as opções', 'O RX e os pontos sugeridos, isoladamente, não estabelecem o tratamento. Os critérios abaixo só valem quando aplicáveis e revisados.')
  if (d.idade! >= 65) return saida('individualizar', 'Individualizar pela demanda e pelas preferências', 'Na população geralmente definida como 65 anos ou mais, a diretriz não encontra melhora média dos resultados relatados pelo paciente em longo prazo com a cirurgia. Isso não proíbe fixação nem dispensa avaliar demanda, padrão, estabilidade e objetivos.')
  if (criterios.some((c) => c.excedido)) return saida('discutir-fixacao', 'Há critério para discutir fixação', 'Em adultos com menos de 65 anos nos estudos, exceder um destes limites após redução favorece a discussão de fixação. A recomendação tem força moderada e deve ser integrada à avaliação clínica e às preferências; não é indicação automática.')
  if (pendencias.length) return saida('incompleto', 'A comparação ainda está incompleta', 'Não foi demonstrado um critério excedido nos dados disponíveis; isso não significa que os critérios ausentes estejam normais.')
  return saida('discutir-conservador', 'Pode-se discutir tratamento conservador e acompanhamento', 'Os três limites pós-redução não foram excedidos nos dados revisados. Isso não comprova estabilidade, não exclui outros motivos para fixação e exige acompanhar a manutenção da redução.')
}
