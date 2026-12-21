/**
 * Faixa do vídeo novo (02/12/2026). Aparece no topo do site no lugar dos avisos comuns do painel
 * (só um aviso de alerta, tom amarelo, vem na frente dela). Para anunciar um vídeo, troque null por
 * { id, texto, slug }; quem fechou a faixa de um vídeo volta a ver a do seguinte, porque o id muda.
 * Sem anúncio agora: o do vídeo 16 (instabilidade anterior do ombro) saiu em 10/12/2026, a pedido do Tales.
 */
export interface AnuncioVideo { id: string; texto: string; slug: string }
export const ANUNCIO_VIDEO: AnuncioVideo | null = null
