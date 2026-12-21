import type { DadosModulo } from './dadosExportacao'
import { SEM_REFERENCIA, textoReferencia } from '../v2/laudo/referencias'

/** A bancada antiga guarda só o nome das linhas. Só os nomes inequívocos têm equivalência. */
const ids: Record<string, [string, string]> = {
  'HKA': ['joelho', 'hka-interno'], 'HKA previsto': ['joelho', 'hka-interno'],
  'mLDFA': ['joelho', 'mldfa'], 'mMPTA': ['joelho', 'mpta'], 'JLCA': ['joelho', 'jlca'],
  'MAD': ['joelho', 'mad'], 'Linha de carga': ['joelho', 'wbl'],
  'Insall-Salvati': ['joelho-perfil', 'insall-salvati'], 'Caton-Deschamps': ['joelho-perfil', 'caton-deschamps'],
  'Blackburne-Peel': ['joelho-perfil', 'blackburne-peel'], 'Slope tibial posterior': ['joelho-perfil', 'slope'],
  'Afundamento articular': ['placa', '2.1-afundamento-articular'], 'Alargamento do planalto': ['placa', '2.4-alargamento-planalto'],
  'Espaço medial': ['tornozelo', '2.1-espaco-medial'], 'Espaço tibiofibular': ['tornozelo', '2.3-espaco-tibiofibular'],
  'Entre o plafond e a cúpula do tálus': ['tornozelo', '2.9-inclinacao-talar'],
  'Inclinação da linha estiloide–canto ulnar': ['radio-distal', '2.1-inclinacao-radial'],
  'Estiloide ao canto ulnar, ao longo do eixo': ['radio-distal', '2.2-altura-radial'],
  'Ulna em relação ao canto ulnar do rádio': ['radio-distal', '2.3-variancia-ulnar'],
  'Inclinação da linha das bordas': ['radio-distal', '2.4-tilt-volar'],
}

export function referenciaModulo(d: Pick<DadosModulo, 'chave' | 'escala'>, nome: string) {
  const chave = d.chave === 'fratura-transtrocanterica' && ['Lado fraturado', 'Outro lado'].includes(nome)
    ? ['transtrocanterica', '2.4-ccd'] : ids[nome.replace(/^Depois: /, '')]
  return chave ? textoReferencia(chave[0], { id: chave[1], rot: nome }, d.escala.tipo === 'estimada') : SEM_REFERENCIA
}
