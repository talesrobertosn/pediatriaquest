import { SEM_REFERENCIA, textoReferencia } from './referencias'

/** Um par explícito evita inferir uma grandeza apenas pelo número ou pela unidade da etiqueta. */
export type ReferenciaRotulo = [chave: string, id: string] | 'sem'

export function linhasDoRotulo(ref: ReferenciaRotulo, max = 29) {
  const texto = ref === 'sem' ? SEM_REFERENCIA : textoReferencia(ref[0], { id: ref[1] })
  const linhas: string[] = []
  let atual = ''
  for (const palavra of texto.split(/\s+/)) {
    if (atual && atual.length + palavra.length + 1 > max) {
      linhas.push(atual)
      atual = ''
    }
    atual = atual ? atual + ' ' + palavra : palavra
  }
  return [...linhas, atual]
}

/** O diâmetro nominal e a inclinação projetada têm significados e fontes diferentes. */
export function rotulosCupula(tamanho: string, inclinacao: number) {
  return {
    tamanho: { texto: `Cúpula ${tamanho}`, ref: 'sem' as const },
    inclinacao: { texto: `Inclinação ${inclinacao.toFixed(1).replace('.', ',')}°`, ref: ['quadril', 'inclinacao-cupula'] as ReferenciaRotulo },
  }
}
