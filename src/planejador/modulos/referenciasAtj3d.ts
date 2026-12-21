/** Origem dos números da cena. Não são faixas de normalidade, alvos ou dimensões comerciais. */
const atlas = 'Atlas Z-Anatomy / BodyParts3D, geometria do modelo 3D'
export const ORIGENS_ATJ_3D = {
  cabeca: { ref: 'Diâmetro da esfera ajustada aos vértices da cabeça femoral', fonte: atlas },
  femur: { ref: 'Distância máxima de cada côndilo ao plano distal, no eixo mecânico', fonte: atlas },
  tibia: { ref: 'Distância máxima de cada compartimento ao plano tibial, no eixo mecânico', fonte: atlas },
  volume: { ref: 'Volume das porções removidas pelos planos de corte', fonte: 'Atlas Z-Anatomy / BodyParts3D, operação booleana com Manifold' },
  eixo: { ref: 'Ângulo entre os eixos mecânicos projetados no plano coronal', fonte: atlas },
  resseccao: { ref: 'Distância do ponto mais saliente da tíbia ao plano de corte', fonte: atlas },
  inserto: { ref: 'Altura máxima entre os extremos da malha do inserto, sem valor nominal comercial', fonte: 'Malha genérica do planejador, eixo proximal do polietileno' },
} as const
