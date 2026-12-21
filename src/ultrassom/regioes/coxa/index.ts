import type { CaixaCena } from '../../cena/voxelizar'
import { papelPadrao } from '../papel'
import type { Regiao } from '../tipos'

/** Coxa direita, metade de cima: da tuberosidade isquiática ao meio da coxa (mm do atlas). */
const CAIXA: CaixaCena = { min: [-175, -75, 660], max: [-5, 95, 830], espacamentoMm: 1 }

/**
 * A coxa direita (Etapa G, 04/12/2026): a origem dos isquiotibiais, o reto femoral e o isquiático no meio da coxa,
 * para as lesões musculares do esporte. Ajustes de quem examina, sem valor normal: ver docs/ultrassom/REVISAR.md.
 */
export const COXA: Regiao = {
  id: 'coxa',
  nome: 'Coxa direita',
  artigo: 'a coxa',
  grupo: 'Membro inferior',
  resumo: 'Origem dos isquiotibiais, reto femoral e nervo isquiático (lesões musculares)',
  caixa: CAIXA,
  versao: 'coxa-v1',
  camadas: ['bone', 'muscle', 'connective', 'fascia', 'vessel', 'nerve'],
  camera: [-240, 420, 120],
  distanciaCamera: 560,
  tendaoRaioMm: 4,
  subcutaneoMm: 6,
  papel: papelPadrao({ caixa: CAIXA, excluir: /capsule/ }),
  tendoes: {},
  vistas: [
    {
      id: 'isquiotibiais-origem', nome: 'Origem dos isquiotibiais',
      procure: 'Eixo curto sobre a tuberosidade isquiática: o tendão conjunto do bíceps femoral e do semitendinoso, oval e brilhante, saindo do osso, com o semimembranoso do lado de fora e o isquiático lateral a eles.',
      alvo: 'long_head_of_biceps_femoris_r', soTendao: true, recorte: { z: [775, 815] }, rotacaoDeg: 90, profundidadeMm: 60, frequenciaMHz: 8, caminhoMaisCurto: true,
    },
    {
      id: 'isquiotibiais-longo', nome: 'Isquiotibiais no eixo longo',
      procure: 'Gire 90°: o tendão conjunto descendo da tuberosidade isquiática e virando músculo; a ruptura proximal deixa o tendão retraído e um hematoma entre ele e o osso.',
      alvo: 'long_head_of_biceps_femoris_r', soTendao: true, recorte: { z: [760, 815] }, rotacaoDeg: 0, profundidadeMm: 60, frequenciaMHz: 8, caminhoMaisCurto: true,
    },
    {
      id: 'reto-femoral', nome: 'Reto femoral no eixo curto',
      procure: 'Na frente da coxa: o reto femoral redondo, com a aponeurose central brilhante em vírgula no meio (onde ele rompe na lesão do chute), por cima do vasto intermédio e do fêmur.',
      alvo: 'rectus_femoris_muscle_r', recorte: { z: [690, 740] }, rotacaoDeg: 90, profundidadeMm: 60, frequenciaMHz: 8, caminhoMaisCurto: true,
    },
    {
      id: 'isquiatico-coxa', nome: 'Nervo isquiático na coxa',
      procure: 'Atrás, no meio da coxa: o isquiático achatado e em favo de mel entre a cabeça longa do bíceps femoral e o semimembranoso, por cima do adutor magno.',
      alvo: 'sciatic_nerve_r', recorte: { z: [690, 740] }, rotacaoDeg: 90, profundidadeMm: 60, frequenciaMHz: 8, caminhoMaisCurto: true,
    },
  ],
  nervos: [{ nome: 'Nervos da coxa', ids: ['sciatic_nerve_r'] }],
  vistaInicial: 'isquiotibiais-origem',
}
