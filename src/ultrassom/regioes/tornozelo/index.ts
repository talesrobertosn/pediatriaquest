import { TECIDO } from '../../cena/tecidos'
import type { CaixaCena } from '../../cena/voxelizar'
import { papelPadrao } from '../papel'
import type { Regiao } from '../tipos'

/** Tornozelo direito: do terço distal da perna ao mediopé (mm do atlas). */
const CAIXA: CaixaCena = { min: [-140, -70, 15], max: [-25, 110, 165], espacamentoMm: 0.7 }

/** O tornozelo direito (04/12/2026). Ajustes de quem examina, sem valor normal: ver docs/ultrassom/REVISAR.md. */
export const TORNOZELO: Regiao = {
  id: 'tornozelo',
  nome: 'Tornozelo direito',
  artigo: 'o tornozelo',
  grupo: 'Membro inferior',
  resumo: 'Tendão do calcâneo, ligamentos laterais, fibulares, túnel do tarso e tibial anterior',
  caixa: CAIXA,
  versao: 'tornozelo-v1',
  camadas: ['bone', 'muscle', 'connective', 'fascia', 'vessel', 'nerve'],
  camera: [-380, -260, 150],
  distanciaCamera: 420,
  tendaoRaioMm: 3.5,
  subcutaneoMm: 2.5,
  // Entre os tendões sobra vão (o tendão não cresce como o músculo): tecido frouxo e gorduroso, mais escuro que eles.
  tecidoDoVao: TECIDO.gorduraSubcutanea,
  papel: papelPadrao({ caixa: CAIXA, excluir: /capsule|plantar_aponeurosis/, bolsas: /retrocalcaneal|subtendinous_bursa_of_calcaneal/ }),
  tendoes: {},
  vistas: [
    {
      id: 'aquiles-longo', nome: 'Tendão do calcâneo no eixo longo',
      procure: 'O tendão fibrilar e espesso até o calcâneo, com a gordura de Kager embaixo e a bolsa retrocalcânea na ponta.',
      alvo: 'calcaneal_tendon_r', recorte: { z: [55, 130] }, rotacaoDeg: 0, profundidadeMm: 30, frequenciaMHz: 12, phiDeg: 180,
    },
    {
      id: 'aquiles-curto', nome: 'Tendão do calcâneo no eixo curto',
      procure: 'O tendão em meia-lua, de bordas nítidas, sobre a gordura de Kager.',
      alvo: 'calcaneal_tendon_r', recorte: { z: [80, 100] }, rotacaoDeg: 90, profundidadeMm: 25, frequenciaMHz: 13, phiDeg: 180,
      trilho: {
        deMm: -60, ateMm: 5, de: 'Panturrilha', ate: 'Calcanhar',
        paradas: [
          { mm: -60, texto: 'Junção miotendínea: o tendão do calcâneo ainda é uma faixa larga e fina por trás dos músculos profundos, com o flexor longo do hálux grande embaixo.' },
          { mm: -40, texto: 'O tendão fica mais estreito e mais grosso; o plantar delgado corre do lado medial, e a veia safena parva e o nervo sural do lado lateral.' },
          { mm: -20, texto: 'Porção média: o tendão em meia-lua, de bordas nítidas, sobre a gordura de Kager. É onde mais aparece a tendinopatia da porção média.' },
          { mm: 0, texto: 'Perto da inserção: o tendão se alarga e achata antes de chegar ao calcâneo, com a gordura de Kager e a bolsa retrocalcânea na frente.' },
        ],
      },
    },
    {
      id: 'talofibular-anterior', nome: 'Ligamento talofibular anterior',
      procure: 'Da ponta do maléolo lateral ao colo do tálus: a faixa fibrilar fina e tensa entre os dois ossos.',
      alvo: 'anterior_talofibular_ligament_r', rotacaoDeg: 90, profundidadeMm: 20, frequenciaMHz: 14, caminhoMaisCurto: true,
    },
    {
      id: 'calcaneofibular', nome: 'Ligamento calcaneofibular',
      procure: 'Abaixo do maléolo lateral, por baixo dos tendões fibulares, descendo até o calcâneo.',
      alvo: 'calcaneofibular_ligament_r', rotacaoDeg: 0, profundidadeMm: 25, frequenciaMHz: 13, caminhoMaisCurto: true,
    },
    {
      id: 'fibulares', nome: 'Tendões fibulares',
      procure: 'Atrás do maléolo lateral: o fibular curto colado ao osso e o longo por fora dele, na mesma bainha.',
      alvo: 'fibularis_brevis_muscle_r', soTendao: true, recorte: { z: [55, 90] }, rotacaoDeg: 90, profundidadeMm: 20, frequenciaMHz: 14, caminhoMaisCurto: true,
    },
    {
      id: 'tunel-do-tarso', nome: 'Túnel do tarso',
      procure: 'Atrás do maléolo medial, em ordem: tibial posterior, flexor longo dos dedos, artéria e veias tibiais, nervo tibial e flexor longo do hálux.',
      alvo: 'tibial_nerve_r', recorte: { z: [55, 90] }, rotacaoDeg: 90, profundidadeMm: 25, frequenciaMHz: 13, caminhoMaisCurto: true,
    },
    {
      id: 'tibial-anterior', nome: 'Tendão do tibial anterior',
      procure: 'Na frente do tornozelo, o maior dos tendões extensores, sob o retináculo, até o cuneiforme medial.',
      alvo: 'tibialis_anterior_muscle_r', soTendao: true, recorte: { z: [60, 120] }, rotacaoDeg: 0, profundidadeMm: 20, frequenciaMHz: 14, caminhoMaisCurto: true,
    },
    {
      id: 'sindesmose', nome: 'Sindesmose anterior',
      procure: 'Acima do talofibular anterior: o ligamento tibiofibular anteroinferior, fibrilar e oblíquo entre a tíbia e a fíbula. Na lesão, o espaço entre os ossos abre com a rotação externa do pé.',
      alvo: 'anterior_tibiofibular_ligament_r', rotacaoDeg: 90, profundidadeMm: 20, frequenciaMHz: 14, caminhoMaisCurto: true,
    },
    {
      id: 'tibial-posterior', nome: 'Tibial posterior no eixo longo',
      procure: 'O tendão do tibial posterior contornando o maléolo medial até o navicular. É o mais largo e o mais anterior dos tendões do túnel do tarso.',
      alvo: 'tibialis_posterior_muscle_r', soTendao: true, recorte: { z: [45, 90] }, rotacaoDeg: 0, profundidadeMm: 20, frequenciaMHz: 14, caminhoMaisCurto: true,
    },
    {
      id: 'deltoide', nome: 'Ligamento deltoide',
      procure: 'Abaixo do maléolo medial: a camada superficial do deltoide abrindo em leque até o calcâneo e o navicular, sob os tendões do túnel do tarso.',
      alvo: 'tibiocalcaneal_ligament_r', rotacaoDeg: 0, profundidadeMm: 20, frequenciaMHz: 14, caminhoMaisCurto: true,
    },
    {
      id: 'fibula-distal', nome: 'Cortical da fíbula distal',
      procure: 'A cortical da fíbula acima do maléolo lateral: uma linha branca, lisa e contínua, com sombra atrás. É aqui que se procura a fratura (degrau ou falha na linha).',
      alvo: 'fibula_r', recorte: { z: [96, 112] }, rotacaoDeg: 0, profundidadeMm: 25, frequenciaMHz: 13, caminhoMaisCurto: true,
    },
  ],
  manobras: [
    {
      id: 'fibulares-luxacao', nome: 'Luxação dos fibulares', vista: 'fibulares', de: 'Repouso', ate: 'Eversão',
      texto: 'Eixo curto atrás do maléolo lateral. Peça para fazer eversão e flexão dorsal contra a sua mão.',
      fim: 'No normal, os dois tendões ficam no sulco, presos pelo retináculo superior. Na lesão do retináculo, o fibular longo (às vezes os dois) salta para cima e para a frente do maléolo e volta ao relaxar.',
      movimentos: [{ ids: ['fibularis_longus_muscle_r', 'fibularis_brevis_muscle_r'], mm: [-3, -6, 0], z: [55, 95] }],
    },
    {
      id: 'gaveta', nome: 'Gaveta anterior', vista: 'talofibular-anterior', de: 'Repouso', ate: 'Gaveta',
      texto: 'Transdutor sobre o talofibular anterior, da ponta da fíbula ao tálus. Segure o calcanhar e puxe o pé para a frente, com a perna parada.',
      fim: 'No normal, o tálus quase não anda e o ligamento fica tenso e reto. Na lesão, o tálus vem para a frente, a distância entre a fíbula e o tálus aumenta e o ligamento não segura (ou falta).',
      movimentos: [{ ids: ['talus_r', 'calcaneus_r'], mm: [0, -5, 0] }],
    },
  ],
  procedimentos: [
    {
      id: 'tibial', nome: 'Bloqueio do nervo tibial no tornozelo', vista: 'tunel-do-tarso', modo: 'no-plano', anguloDeg: 25, lado: -1,
      texto: 'Eixo curto atrás do maléolo medial: a artéria tibial posterior com as veias e, logo atrás, o nervo tibial. A agulha entra por trás, no plano, até o nervo, sem passar pelo feixe.',
      perto: { ids: ['tibial_nerve_r'], mm: 2 },
      evitar: [
        { ids: ['posterior_tibial_artery_r'], aviso: 'A ponta está na artéria tibial posterior: recue e comprima.' },
      ],
      certo: 'Ponta junto do nervo tibial: o líquido deve envolver o nervo.',
    },
  ],
  nervos: [
    { nome: 'Nervos do tornozelo', ids: ['tibial_nerve_r', 'sural_nerve_r', 'deep_fibular_nerve_r', 'superficial_fibular_nerve_r', 'saphenous_nerve_r'] },
  ],
  vistaInicial: 'aquiles-longo',
}
