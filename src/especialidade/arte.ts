import { temRecurso } from './index'

/**
 * Ponto único da arte por especialidade.
 *
 * O Orto guarda os cenários, os bichos e os ícones em pixel em public/pixel, public/mascote e pastas vizinhas.
 * A arte do Ped (Pepê, Gigi, Tatá e o quarto) fica em src/especialidade/arte-ped e entra na tela por
 * `Personagem` (src/especialidade/Personagem.tsx) e `QuartoDaTurma` (src/ped/QuartoDaTurma.tsx).
 * Nenhum sprite do Orto aparece no Ped: todo endereço de arte pedido por `recurso()` e `urlCss()` (src/config.ts)
 * passa por `caminhoDaArte`, que devolve uma imagem transparente. O que falta ilustrar para cada ponto está em
 * docs/ARTE-PONTOS.md; o mapa de troca entra aqui conforme as peças chegarem.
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
 * Próximo passo: trocar o retorno pela peça equivalente de arte-ped conforme as ilustrações chegarem.
 */
export function caminhoDaArte(caminho: string): string | null {
  if (arteDoOrtoLigada() || !ehArteDaCasa(caminho)) return null
  return IMAGEM_VAZIA
}
