import { VISTAS, type Incidencia } from './entrega'
import type { Leitura } from '../motor/lerQualquer'

const PANORAMICAS = ['joelho', 'osteotomia', 'cora']
const JOELHO = ['joelho-curto', 'placa', 'trauma', 'blount']

/** Só comparar as alternativas em que o enquadramento pode inviabilizar os marcos. */
export function rotasParaComparar(rota: string): string[] {
  if (PANORAMICAS.includes(rota)) return [...PANORAMICAS, ...JOELHO]
  if (rota === 'tornozelo') return ['tornozelo', 'pe', 'pe-trauma']
  return []
}

export interface AvisoImagem {
  texto: string
  alternativa?: string
  acao?: string
}

/** A confiança é a mesma de "Provável" na folha de leitura, sem valor diagnóstico.
 * Não usar a última região, o nome do arquivo ou as proporções da imagem como prova. */
export function conferirEnquadramento(rota: string, vista: Incidencia, leituras: Leitura[]): AvisoImagem | undefined {
  const panorama = PANORAMICAS.includes(rota)
  if (!panorama && rota !== 'tornozelo') return
  if (vista === 'perfil' && panorama) return {
    texto: 'Você indicou um perfil. Para medir o eixo do membro inteiro, use uma panorâmica de frente.',
    alternativa: 'joelho-perfil', acao: 'Abrir Joelho em perfil',
  }
  if (vista !== 'nao-sei' && !VISTAS[vista].includes('ap')) {
    return { texto: 'A incidência indicada não é a vista de frente que esta ferramenta pede.' }
  }
  const opcoes = rotasParaComparar(rota)
  const candidatas = leituras.filter(l => opcoes.includes(l.rota) && l.confianca >= 0.5 && l.confianca <= 1)
  const aceita = (l: Leitura) => panorama ? PANORAMICAS.includes(l.rota) : l.rota === 'tornozelo'
  const compativel = candidatas.some(aceita)
  const outra = candidatas.some(l => !aceita(l) && !(l.rota === 'pe-trauma' && l.caso))
  if (compativel && !outra) return
  const possivel = outra && !compativel
  if (panorama) return {
    texto: possivel ? 'Parece uma radiografia curta do joelho. O eixo do membro exige quadril, joelho e tornozelo na mesma imagem.'
      : 'O quadril, o joelho e o tornozelo aparecem juntos? Se só o joelho aparece, use a ferramenta de radiografia curta.',
    alternativa: 'joelho-curto', acao: 'Abrir Joelho em radiografia curta',
  }
  return {
    texto: possivel ? 'Parece uma imagem do pé. Para medir o tornozelo, os dois maléolos precisam aparecer.'
      : 'Os dois maléolos aparecem? Se a imagem mostra apenas o pé em AP com carga, use a ferramenta do pé.',
    alternativa: 'pe', acao: 'Abrir Pé com carga',
  }
}
