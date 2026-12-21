/**
 * Limiares de confiança do "Medir sozinho" calibrados pela avaliação (docs/planejador/MEDIR-SOZINHO-AVALIACAO.md,
 * "Calibração para o máximo", 15/12/2026). Metas: "alta" com acerto de pelo menos 90%; "moderada" de pelo menos 75%;
 * o resto vira "marque você". O acerto é o do teste (erro abaixo de 5 mm, ou até 3 vezes a incerteza de quem marcou
 * nas referências; perpendicular à linha nos pontos de eixo). Os números e a prova de cada limiar estão no documento.
 *
 * Só se afrouxa onde há medida em radiografia nova (deixa-um-fora ou referências externas): pelve com a rede e hálux.
 * Nas ferramentas com um caso modelo só (aumento de dados) o número engana, então ficam os limiares gerais
 * (LIMIAR_ALTA e LIMIAR_MEDIA, de contrato.ts). A confiança sai do motor em degraus (0,40 / 0,62 / 0,80): o limiar é
 * a posição do degrau, não um número fino, e por isso é por ferramenta, não por marco (poucos pontos por marco).
 */
import { LIMIAR_ALTA, LIMIAR_MEDIA, type NivelMotor } from './contrato'

export interface Limiares { alta: number; media: number }

export const LIMIARES_GERAIS: Limiares = { alta: LIMIAR_ALTA, media: LIMIAR_MEDIA }

/**
 * Pelve AP com a rede (transtrocantérica e colo do fêmur): a cabeça e o eixo que a rede e o círculo clássico
 * confirmam saem em 0,62 e acertaram 35 de 35 (deixa-um-fora); com 0,80 foram 39 de 42. "Alta" a partir de 0,60:
 * 76 de 79 pontos certos (96%), contra 39 de 42 com o limiar de 0,75. Sem a rede, o degrau 0,62 acertou 8 de 9: fica o geral.
 */
const PELVE_COM_REDE: Limiares = { alta: 0.6, media: LIMIAR_MEDIA }
/** Hálux (pé AP, eixos pelas corticais): 60 de 60 certos de 0,59 para cima (48 pontos de radiografias externas). */
const HALUX: Limiares = { alta: 0.55, media: LIMIAR_MEDIA }

export function limiaresMedir(chave: string, o: { rede?: boolean; halux?: boolean } = {}): Limiares {
  if (o.halux) return HALUX
  const rota = chave.split(/[:#]/)[0]
  if ((rota === 'transtrocanterica' || rota === 'colo-femur') && o.rede) return PELVE_COM_REDE
  return LIMIARES_GERAIS
}

export const nivelCom = (c: number, l: Limiares): NivelMotor => (c >= l.alta ? 'alta' : c >= l.media ? 'moderada' : 'baixa')
