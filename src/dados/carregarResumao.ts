import { CONTEUDO_PROTEGIDO, recurso } from '../config'
import { pedirResumao } from './cofre'
import type { DadosResumao } from './resumao'

/**
 * O resumão (frases que caem), lido uma vez por página. Com o cofre (Tales, 11/12/2026), vem do servidor:
 * inteiro para quem assina; para os demais, a amostra (`previa`). Quem assina depois de abrir recebe o inteiro
 * na próxima leitura (`premium` pedido e prévia guardada: pede de novo).
 */
let pedido: Promise<DadosResumao | null> | null = null
let guardado: (DadosResumao & { previa?: boolean }) | null = null

export function carregarResumao(premium = false): Promise<DadosResumao | null> {
  if (pedido && guardado?.previa && premium) pedido = null
  pedido ??= (CONTEUDO_PROTEGIDO
    ? pedirResumao<DadosResumao & { previa?: boolean }>()
    : fetch(recurso('acervo/resumao.json')).then((r) => (r.ok ? r.json() as Promise<DadosResumao> : null))
  ).then((d) => { guardado = d; return d }, (erro) => { pedido = null; throw erro })
  return pedido
}
