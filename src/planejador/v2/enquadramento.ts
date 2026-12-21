/** ViewBox que contém a imagem inteira e reserva espaço para os controles do visor. */
export function enquadrarImagem(largura: number, altura: number, visorW: number, visorH: number, rodape = 78, lateral = 0) {
  if (![largura, altura, visorW, visorH].every((n) => Number.isFinite(n) && n > 0)) throw new Error('Dimensões inválidas para enquadrar a imagem')
  const margem = Math.min(12, visorW / 8, visorH / 8)
  const reserva = Math.min(rodape, visorH / 3)
  const utilH = Math.max(1, visorH - reserva)
  const utilW = visorW - Math.min(lateral, visorW / 4)
  const escala = Math.min(Math.max(1, utilW - margem * 2) / largura, Math.max(1, utilH - margem * 2) / altura)
  const w = visorW / escala, h = visorH / escala
  return { x: largura / 2 - utilW / 2 / escala, y: altura / 2 - utilH / 2 / escala, w, h }
}
