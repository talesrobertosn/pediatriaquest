export interface ItemAjuda {
  id: string
  nome: string
  sigla: string
  oQueE: string
  comoMarcar: string
  referencia: { texto: string; fonte: string; conferir: boolean } | null
  armadilha: string | null
  revisadoPeloTales?: boolean
}

// Um único índice para os cartões, o glossário e a busca. O módulo faz parte da chave:
// há nomes, siglas e até identificadores iguais em ossos diferentes.
const json = import.meta.glob<ItemAjuda[]>('../../../docs/planejador/conteudo/ajuda/*.json', { eager: true, import: 'default' })
export const TEXTOS_AJUDA = Object.fromEntries(Object.entries(json).map(([p, itens]) => [p.split('/').pop()!.slice(0, -5), itens]))

export function aj(arquivo: string, id: string): ItemAjuda | undefined {
  return TEXTOS_AJUDA[arquivo]?.find(x => x.id === id)
}

export const precisaConferir = (item: ItemAjuda) => !item.revisadoPeloTales || !!item.referencia?.conferir

export const SEM_FONTE_AJUDA = 'referência: sem fonte cadastrada'

/** A faixa da medida atual tem prioridade sobre a descrição geral da técnica. */
export function referenciaAjuda(r: { texto: string; fonte?: string } | null): string {
  if (!r?.fonte?.trim()) return SEM_FONTE_AJUDA
  return r.texto.trim() ? `referência: ${r.texto} (${r.fonte})` : `fonte: ${r.fonte}`
}
