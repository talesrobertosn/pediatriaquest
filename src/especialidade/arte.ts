import { temRecurso } from './index'

/**
 * Ponto único da arte por especialidade.
 *
 * O Orto guarda os cenários, os bichos e os ícones em pixel em public/pixel, public/mascote e pastas vizinhas.
 * O Ped terá a arte dele em public/desenho (Pepê, Gigi e Tatá). Enquanto ela não chega, nenhum sprite do Orto
 * aparece: todo endereço de arte pedido por `recurso()` e `urlCss()` (src/config.ts) passa por `caminhoDaArte`,
 * que hoje devolve uma imagem transparente. Quando a arte do Ped chegar, o mapa de troca entra aqui.
 */
const PASTAS_DE_ARTE_DO_ORTO = /^\/?(pixel|mascote|ranking|emblemas|eventos|conquistas|convite)\//

/** Imagem transparente de 1 x 1: ocupa o lugar do sprite sem pedido de rede nem erro 404. */
export const IMAGEM_VAZIA = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='

/** A arte em pixel do Orto pode aparecer neste site? */
export const arteDoOrtoLigada = (): boolean => temRecurso('artePixel')

/** O caminho é de arte da casa (e não de conteúdo, como a imagem de uma questão)? */
export const ehArteDaCasa = (caminho: string): boolean => PASTAS_DE_ARTE_DO_ORTO.test(caminho)

/**
 * Para onde vai um pedido de arte. `null` quer dizer "use o caminho original".
 * Fase 2 do Ped: trocar o retorno por `desenho/<equivalente>` conforme as peças forem chegando.
 */
export function caminhoDaArte(caminho: string): string | null {
  if (arteDoOrtoLigada() || !ehArteDaCasa(caminho)) return null
  return IMAGEM_VAZIA
}
