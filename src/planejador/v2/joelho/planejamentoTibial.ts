import { tipoDeCunha } from '../../nucleo/deformidade'
import { ponto, sub, type Vec } from '../../nucleo/geometria'
import type { MarcosMembro } from '../../nucleo/membro'

// Referência da especificação UX2-18, sem fonte nos livros locais. Nunca altera o cálculo ou a conduta.
export const FUJISAWA = 62.5
export const CORRECAO_GRANDE = 15
export const avisarCorrecao = (graus: number) => Number.isFinite(graus) && Math.abs(graus) > CORRECAO_GRANDE

/** Abertura e lado dependem do giro e dos marcos atuais, inclusive quando a imagem está espelhada. */
export function descreverCunha(m: MarcosMembro, entrada: Vec, dobradica: Vec, rotacao: number) {
  const tipo = tipoDeCunha(entrada, dobradica, m.tornozelo, rotacao)
  if (!tipo) return 'Tipo de cunha indeterminado'
  if (tipo === 'neutra') return 'Cunha neutra'
  const sentido = ponto(sub(entrada, dobradica), sub(m.planaltoMedial, m.planaltoLateral))
  const lado = sentido > 0 ? 'medial' : sentido < 0 ? 'lateral' : 'a conferir'
  return `Cunha de ${tipo} na borda ${lado}`
}
