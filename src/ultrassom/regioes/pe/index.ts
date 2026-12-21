import { TECIDO } from '../../cena/tecidos'
import type { CaixaCena } from '../../cena/voxelizar'
import { girarCaixa, girarRecorte, type Giro } from '../giro'
import { papelPadrao } from '../papel'
import type { Regiao } from '../tipos'

/** Pé direito, no atlas original: do calcâneo aos dedos, da sola ao dorso (mm do atlas). */
const CAIXA_ATLAS: CaixaCena = { min: [-150, -140, 0], max: [-48, 96, 72], espacamentoMm: 0.7 }

/**
 * O pé girado 90° em volta do eixo de lado a lado: o eixo do pé fica vertical (o calcâneo em cima, os dedos
 * embaixo) e a sola vira para trás, onde a pele do simulador alcança (ver giro.ts).
 */
const GIRO: Giro = { graus: 90, centro: [-100, -20, 36] }
const recorte = (r: Parameters<typeof girarRecorte>[1]) => girarRecorte(GIRO, r)

/**
 * O pé direito (Etapa G, 04/12/2026): a fáscia plantar na origem do calcâneo, o espaço intermetatarsal (neuroma de
 * Morton) e a placa plantar. Ajustes de quem examina, sem valor normal: ver docs/ultrassom/REVISAR.md.
 */
export const PE: Regiao = {
  id: 'pe',
  nome: 'Pé direito',
  artigo: 'o pé',
  grupo: 'Membro inferior',
  resumo: 'Fáscia plantar, espaço intermetatarsal (Morton) e placa plantar',
  giro: GIRO,
  caixa: girarCaixa(GIRO, CAIXA_ATLAS),
  versao: 'pe-v1',
  camadas: ['bone', 'muscle', 'connective', 'fascia', 'vessel', 'nerve'],
  camera: [-260, 380, 40],
  distanciaCamera: 420,
  tendaoRaioMm: 3,
  subcutaneoMm: 3,
  // A sola tem um coxim gorduroso espesso, mais escuro que a fáscia.
  tecidoDoVao: TECIDO.gorduraSubcutanea,
  papel: papelPadrao({ caixa: CAIXA_ATLAS, excluir: /capsule|regiao_/ }),
  tendoes: {},
  vistas: [
    {
      id: 'fascia-plantar-longo', nome: 'Fáscia plantar no eixo longo',
      procure: 'Pela sola, sob o calcâneo: a fáscia plantar como uma faixa fibrilar e brilhante saindo do tubérculo medial do calcâneo, por baixo do coxim gorduroso; na fasciíte ela fica espessa e escura perto do osso.',
      alvo: 'plantar_aponeurosis_r', recorte: recorte({ y: [35, 75] }), rotacaoDeg: 0, profundidadeMm: 30, frequenciaMHz: 11, caminhoMaisCurto: true,
    },
    {
      id: 'fascia-plantar-curto', nome: 'Fáscia plantar no eixo curto',
      procure: 'Gire 90° na origem: a fáscia vira uma faixa achatada sob o calcâneo, com o coxim por baixo e os músculos curtos da sola por cima.',
      alvo: 'plantar_aponeurosis_r', recorte: recorte({ y: [45, 60] }), rotacaoDeg: 90, profundidadeMm: 30, frequenciaMHz: 11, caminhoMaisCurto: true,
    },
    {
      id: 'morton', nome: 'Espaço intermetatarsal (Morton)',
      procure: 'Pela sola, entre as cabeças do 3º e do 4º metatarsos, no eixo curto: o nervo digital comum passa sob o ligamento intermetatarsal; o neuroma de Morton é um nódulo escuro ali, que escapa ao apertar o antepé dos lados.',
      alvo: 'common_plantar_digital_branches_of_lateral_plantar_nerve_r', recorte: recorte({ y: [-70, -40] }), rotacaoDeg: 90, profundidadeMm: 25, frequenciaMHz: 13, caminhoMaisCurto: true,
    },
    {
      id: 'placa-plantar', nome: 'Placa plantar do 2º dedo',
      procure: 'Pela sola, no eixo longo da 2ª metatarsofalângica: a placa plantar é a faixa fibrocartilaginosa e brilhante sob a cabeça do metatarso, presa na base da falange, com o flexor por baixo.',
      alvo: 'plantar_metatarsophalangeal_ligaments_r', recorte: recorte({ x: [-104, -84] }), rotacaoDeg: 0, profundidadeMm: 20, frequenciaMHz: 13, caminhoMaisCurto: true,
    },
  ],
  procedimentos: [
    {
      id: 'fascia-plantar', nome: 'Infiltração da fáscia plantar', vista: 'fascia-plantar-longo', modo: 'no-plano', anguloDeg: 20, lado: 1,
      texto: 'Eixo longo na sola, sobre o calcâneo: a fáscia plantar fibrilar saindo do tubérculo medial. A agulha entra pela ponta do transdutor, no plano, até a face profunda da fáscia, junto da inserção.',
      perto: { ids: ['plantar_aponeurosis_r'], mm: 2 },
      evitar: [
        { ids: ['lateral_plantar_nerve_r', 'medial_plantar_nerve_r'], aviso: 'A ponta tocou um nervo plantar: recue.' },
      ],
      certo: 'Ponta junto da fáscia, na inserção: é aqui que se faz a infiltração.',
    },
  ],
  nervos: [
    { nome: 'Nervos da sola', ids: ['medial_plantar_nerve_r', 'lateral_plantar_nerve_r', 'common_plantar_digital_branches_of_medial_plantar_nerve_r', 'common_plantar_digital_branches_of_lateral_plantar_nerve_r'] },
  ],
  vistaInicial: 'fascia-plantar-longo',
}
