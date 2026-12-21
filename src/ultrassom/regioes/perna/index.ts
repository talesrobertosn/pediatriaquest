import type { CaixaCena } from '../../cena/voxelizar'
import { papelPadrao } from '../papel'
import type { Regiao } from '../tipos'

/** Perna direita, panturrilha: do meio da perna até abaixo do joelho (mm do atlas). */
const CAIXA: CaixaCena = { min: [-140, -10, 200], max: [-25, 112, 420], espacamentoMm: 1 }

/**
 * A panturrilha direita (Etapa G, 04/12/2026): o gastrocnêmio medial sobre o sóleo e o plantar delgado, onde
 * acontece a "perna de tenista". Ajustes de quem examina, sem valor normal: ver docs/ultrassom/REVISAR.md.
 */
export const PERNA: Regiao = {
  id: 'perna',
  nome: 'Panturrilha direita',
  artigo: 'a panturrilha',
  grupo: 'Membro inferior',
  resumo: 'Gastrocnêmio medial, sóleo e plantar delgado ("perna de tenista")',
  caixa: CAIXA,
  versao: 'perna-v1',
  camadas: ['bone', 'muscle', 'connective', 'fascia', 'vessel', 'nerve'],
  camera: [-260, 420, 300],
  distanciaCamera: 520,
  tendaoRaioMm: 3,
  subcutaneoMm: 4,
  papel: papelPadrao({ caixa: CAIXA, excluir: /capsule/ }),
  tendoes: {},
  vistas: [
    {
      id: 'gastrocnemio-medial-longo', nome: 'Gastrocnêmio medial no eixo longo',
      procure: 'Atrás e por dentro da panturrilha: o gastrocnêmio medial termina em ponta sobre o sóleo, os dois separados pela aponeurose brilhante. Na "perna de tenista", a ponta se solta e fica líquido entre os dois.',
      alvo: 'medial_head_of_gastrocnemius_r', recorte: { z: [230, 300] }, rotacaoDeg: 0, profundidadeMm: 45, frequenciaMHz: 9, caminhoMaisCurto: true,
    },
    {
      id: 'gastrocnemio-medial-curto', nome: 'Gastrocnêmio medial no eixo curto',
      procure: 'Gire 90° na ponta do gastrocnêmio medial: o músculo em crescente por cima do sóleo, com a aponeurose entre os dois.',
      alvo: 'medial_head_of_gastrocnemius_r', recorte: { z: [255, 285] }, rotacaoDeg: 90, profundidadeMm: 45, frequenciaMHz: 9, caminhoMaisCurto: true,
    },
    {
      id: 'plantar-delgado', nome: 'Tendão do plantar delgado',
      procure: 'Entre o gastrocnêmio medial e o sóleo: o tendão fino e brilhante do plantar delgado, que desce até o calcâneo ao lado do tendão do calcâneo.',
      alvo: 'plantaris_muscle_r', soTendao: true, recorte: { z: [240, 300] }, rotacaoDeg: 90, profundidadeMm: 40, frequenciaMHz: 10, caminhoMaisCurto: true,
    },
  ],
  nervos: [{ nome: 'Nervos da perna', ids: ['tibial_nerve_r'] }],
  vistaInicial: 'gastrocnemio-medial-longo',
}
