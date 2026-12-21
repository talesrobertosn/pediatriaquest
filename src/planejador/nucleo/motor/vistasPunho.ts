import { LIMIAR_MEDIA, type MarcoSugerido, type ResultadoMotor } from './contrato'

/** Na ordem de marcação da tela. Degrau, implante e calibração são manuais.
 * A gota é estimada pelo atlas, embora não tenha molde no modelo de punho. */
export const idsPorVistaPunho = {
  PA: ['eixoA', 'eixoB', 'estiloide', 'cantoUlnar', 'cabecaUlna'],
  perfil: ['eixoLA', 'eixoLB', 'bordaVolar', 'bordaDorsal', 'gotaBase', 'gotaPonta', 'corVol', 'corDor'],
}

export interface VistaPunho {
  vista: keyof typeof idsPorVistaPunho
  f: 'radio-distal#1' | 'radio-distal#2'
  /** Retângulo na imagem original, antes da redução para o worker. */
  x0: number
  w: number
  h: number
}
export interface LeituraPunho extends ResultadoMotor {
  /** Pixels no recorte reduzido por pixel da imagem original. */
  k: number
}
export interface ResultadoPunho extends ResultadoMotor {
  avisos: string[]
  vistas: { vista: VistaPunho['vista']; falhou: boolean; marcos: MarcoSugerido[] }[]
}

function globais({ vista, x0, w, h }: VistaPunho, { marcos, k }: LeituraPunho): MarcoSugerido[] {
  if (!(k > 0 && Number.isFinite(k))) return []
  const unicos = new Map<string, MarcoSugerido>()
  for (const m of marcos) {
    if (!idsPorVistaPunho[vista].includes(m.id)) continue
    const x = m.p && m.p.x / k, y = m.p && m.p.y / k
    const valido = x !== null && y !== null && x >= 0 && x < w && y >= 0 && y < h
      && Number.isFinite(m.confianca) && m.confianca >= 0 && m.confianca <= 1
    const candidato = valido ? { ...m, p: { x: x0 + x, y } } : { ...m, p: null, confianca: 0 }
    const atual = unicos.get(m.id)
    if (!atual || candidato.confianca > atual.confianca || (!atual.p && candidato.p)) unicos.set(m.id, candidato)
  }
  return idsPorVistaPunho[vista].flatMap(id => unicos.get(id) ?? [])
}

/**
 * Recebe um leitor de um único recorte (atlas + modelo do punho). A PA é sempre
 * analisada primeiro, inclusive se estiver à direita. Não se espelha a anatomia.
 * As vistas usam o mesmo worker em sequência para que a falha de uma não cancele
 * um segundo pedido em andamento. As duas listas de saída já estão no quadro inteiro.
 */
export async function medirVistasPunho(
  incidencia: 'ap' | 'perfil' | 'ap-perfil', largura: number, altura: number,
  ler: (vista: VistaPunho) => Promise<LeituraPunho>,
  divisaoX = largura / 2, perfilEsquerda = false,
): Promise<ResultadoPunho> {
  const corte = Math.round(divisaoX)
  const dupla = incidencia === 'ap-perfil'
  if (!Number.isSafeInteger(largura) || !Number.isSafeInteger(altura) || largura < 1 || altura < 1
    || (dupla && !(corte > 0 && corte < largura))) {
    throw new Error('Confira o tamanho da imagem e a posição da divisão entre PA e perfil.')
  }
  const resultado: ResultadoPunho = { marcos: [], avisos: [], ms: 0, vistas: [] }
  const avisos = new Set<string>()
  for (const vista of ['PA', 'perfil'] as const) {
    const pa = vista === 'PA'
    if (!dupla && incidencia !== (pa ? 'ap' : 'perfil')) continue
    const direita = dupla && (pa === perfilEsquerda)
    const x0 = direita ? corte : 0
    const area: VistaPunho = { vista, f: pa ? 'radio-distal#1' : 'radio-distal#2',
      x0, w: dupla && !direita ? corte : largura - x0, h: altura }
    let marcos: MarcoSugerido[] = []
    try {
      const leitura = await ler(area)
      marcos = globais(area, leitura)
      if (Number.isFinite(leitura.ms) && leitura.ms >= 0) resultado.ms += leitura.ms
      for (const aviso of leitura.avisos ?? []) avisos.add(aviso)
    } catch (erro) {
      // A troca de imagem ou incidência cancela o pedido inteiro, não apenas o recorte.
      if (erro instanceof Error && erro.name === 'AbortError') throw erro
      avisos.add(`${pa ? 'PA' : 'Perfil'}: não consegui analisar esta vista. Confira a imagem ou marque os pontos manualmente.`)
    }
    const falhou = !marcos.some(m => m.p && m.confianca >= LIMIAR_MEDIA)
    resultado.vistas.push({ vista, falhou, marcos })
    resultado.marcos.push(...marcos)
  }
  resultado.avisos = [...avisos]
  return resultado
}
