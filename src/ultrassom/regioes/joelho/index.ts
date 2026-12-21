import { TECIDO } from '../../cena/tecidos'
import type { CaixaCena } from '../../cena/voxelizar'
import { papelPadrao } from '../papel'
import type { OrgaoNaCena, Regiao } from '../tipos'

/** Joelho direito: do terço distal da coxa ao terço proximal da perna (mm do atlas). */
const CAIXA: CaixaCena = { min: [-165, -50, 355], max: [-15, 105, 530], espacamentoMm: 0.8 }

/** A gordura de Hoffa, atrás do tendão patelar: o atlas a traz como peça própria. */
const ORGAOS: Record<string, OrgaoNaCena> = { infrapatellar_fat_pad_r: { tecido: TECIDO.gorduraSubcutanea } }

/**
 * O joelho direito (04/12/2026). O tendão patelar e o do quadríceps vêm dentro da malha do reto femoral e saem pela
 * espessura. O recesso suprapatelar entra como bolsa (no exame normal tem uma lâmina fina de líquido).
 */
export const JOELHO: Regiao = {
  id: 'joelho',
  nome: 'Joelho direito',
  artigo: 'o joelho',
  grupo: 'Membro inferior',
  resumo: 'Tendões do quadríceps e patelar, colaterais, meniscos, fossa poplítea e nervo fibular',
  caixa: CAIXA,
  versao: 'joelho-v1',
  camadas: ['bone', 'muscle', 'connective', 'fascia', 'vessel', 'nerve'],
  camera: [-120, -420, 120],
  distanciaCamera: 460,
  tendaoRaioMm: 3.5,
  subcutaneoMm: 4,
  orgaos: ORGAOS,
  papel: papelPadrao({ caixa: CAIXA, excluir: /capsule/, bolsas: /suprapatellar/, orgaos: ORGAOS }),
  tendoes: {},
  vistas: [
    {
      id: 'quadriceps', nome: 'Tendão do quadríceps',
      procure: 'Acima da patela: o tendão fibrilar em camadas, com o recesso suprapatelar e a gordura pré-femoral embaixo.',
      alvo: 'rectus_femoris_muscle_r', soTendao: true, recorte: { z: [466, 500] }, rotacaoDeg: 0, profundidadeMm: 35, frequenciaMHz: 12, caminhoMaisCurto: true,
    },
    {
      id: 'patelar', nome: 'Tendão patelar',
      procure: 'Da ponta da patela à tuberosidade da tíbia: o tendão fibrilar, com a gordura de Hoffa por baixo.',
      alvo: 'rectus_femoris_muscle_r', soTendao: true, recorte: { z: [392, 418] }, rotacaoDeg: 0, profundidadeMm: 35, frequenciaMHz: 12, caminhoMaisCurto: true,
    },
    {
      id: 'colateral-medial', nome: 'Colateral medial e menisco medial',
      procure: 'O ligamento colateral medial em faixa sobre a interlinha, com o corno do menisco triangular e brilhante embaixo.',
      alvo: 'superficial_part_of_tibial_collateral_ligament_r', rotacaoDeg: 0, profundidadeMm: 35, frequenciaMHz: 12, caminhoMaisCurto: true,
    },
    {
      id: 'colateral-lateral', nome: 'Colateral lateral',
      procure: 'Do epicôndilo lateral à cabeça da fíbula: o ligamento fino e o tendão do bíceps femoral chegando junto.',
      alvo: 'fibular_collateral_ligament_r', rotacaoDeg: 0, profundidadeMm: 30, frequenciaMHz: 12, caminhoMaisCurto: true,
    },
    {
      id: 'poplitea', nome: 'Fossa poplítea',
      procure: 'Por trás: a artéria poplítea funda, a veia por cima dela (aperte e ela some) e o nervo tibial mais superficial.',
      alvo: 'popliteal_artery_r', recorte: { z: [440, 480] }, rotacaoDeg: 90, profundidadeMm: 50, frequenciaMHz: 10, phiDeg: 180,
    },
    {
      id: 'fibular-comum', nome: 'Nervo fibular comum',
      procure: 'Atrás da cabeça da fíbula: o nervo pequeno e oval contornando o osso, logo abaixo da pele.',
      alvo: 'common_fibular_nerve_r', recorte: { z: [390, 420] }, rotacaoDeg: 90, profundidadeMm: 25, frequenciaMHz: 14, caminhoMaisCurto: true,
    },
    {
      id: 'suprapatelar', nome: 'Recesso suprapatelar',
      procure: 'Entre a gordura do quadríceps e a pré-femoral: a lâmina fina e escura do recesso; o derrame a deixa mais grossa.',
      alvo: 'suprapatellar_bursa_r', recorte: { z: [496, 530] }, rotacaoDeg: 0, profundidadeMm: 40, frequenciaMHz: 11, caminhoMaisCurto: true,
    },
    {
      id: 'pata-de-ganso', nome: 'Pata de ganso',
      procure: 'Na face medial da tíbia, abaixo da interlinha: os tendões do sartório, do grácil e do semitendíneo se abrindo em leque sobre o colateral medial. A bolsa anserina fica entre eles e o osso.',
      alvo: 'sartorius_muscle_r', soTendao: true, recorte: { z: [360, 395] }, rotacaoDeg: 0, profundidadeMm: 25, frequenciaMHz: 13, caminhoMaisCurto: true,
    },
    {
      id: 'trato-iliotibial', nome: 'Trato iliotibial',
      procure: 'A faixa fibrilar fina do trato iliotibial descendo ao tubérculo de Gerdy; mais acima, ela cruza o epicôndilo lateral, onde dói na síndrome do atrito.',
      alvo: 'iliotibial_tract_r', recorte: { z: [395, 435] }, rotacaoDeg: 0, profundidadeMm: 20, frequenciaMHz: 14, caminhoMaisCurto: true,
    },
    {
      id: 'popliteo', nome: 'Tendão do poplíteo',
      procure: 'O tendão do poplíteo no seu sulco do côndilo femoral lateral, por dentro do colateral lateral.',
      alvo: 'popliteus_muscle_r', soTendao: true, recorte: { z: [425, 455] }, rotacaoDeg: 0, profundidadeMm: 30, frequenciaMHz: 12, caminhoMaisCurto: true,
    },
    {
      id: 'menisco-lateral', nome: 'Menisco lateral',
      procure: 'O corpo do menisco lateral: um triângulo brilhante entre o fêmur e a tíbia, com a base para fora, sob o trato iliotibial.',
      alvo: 'lateral_meniscus_r', rotacaoDeg: 0, profundidadeMm: 30, frequenciaMHz: 12, caminhoMaisCurto: true,
    },
    {
      id: 'biceps-femoral', nome: 'Bíceps femoral distal',
      procure: 'O bíceps femoral descendo até a cabeça da fíbula, com o nervo fibular comum logo atrás e por dentro dele.',
      alvo: 'long_head_of_biceps_femoris_r', soTendao: true, recorte: { z: [400, 440] }, rotacaoDeg: 0, profundidadeMm: 30, frequenciaMHz: 12, caminhoMaisCurto: true,
    },
    {
      id: 'semimembranoso', nome: 'Semimembranoso e gastrocnêmio medial',
      procure: 'No canto posteromedial, eixo curto: o tendão do semimembranoso ao lado da cabeça medial do gastrocnêmio. É entre os dois que o cisto de Baker se comunica com a articulação.',
      alvo: 'semimembranosus_muscle_r', soTendao: true, recorte: { z: [430, 470] }, rotacaoDeg: 90, profundidadeMm: 35, frequenciaMHz: 11, caminhoMaisCurto: true,
    },
  ],
  manobras: [
    {
      id: 'valgo', nome: 'Estresse em valgo', vista: 'colateral-medial', de: 'Repouso', ate: 'Valgo',
      texto: 'Eixo longo sobre o colateral medial, com o joelho fletido uns 20 a 30 graus. Empurre o joelho para dentro com o pé para fora (valgo).',
      fim: 'No normal, o espaço articular medial quase não abre e o colateral fica tenso por cima do menisco. Na lesão, o espaço medial abre mais que no outro joelho e o ligamento aparece frouxo ou interrompido.',
      movimentos: [{ ids: ['tibia_r', 'fibula_r', 'medial_meniscus_r', 'lateral_meniscus_r'], mm: [-2, 0, -3] }],
    },
  ],
  nervos: [
    { nome: 'Nervos do joelho', ids: ['tibial_nerve_r', 'common_fibular_nerve_r', 'saphenous_nerve_r', 'sural_nerve_r', 'medial_sural_cutaneous_nerve_r'] },
  ],
  vistaInicial: 'patelar',
  procedimentos: [
    {
      id: 'suprapatelar', nome: 'Punção do recesso suprapatelar', vista: 'suprapatelar', modo: 'no-plano', anguloDeg: 20, lado: 1,
      texto: 'Eixo longo acima da patela: o recesso é a fenda escura entre a gordura de cima e a gordura sobre o fêmur, embaixo do tendão do quadríceps. A agulha entra pela ponta do transdutor e vai no plano até a fenda.',
      alvos: ['suprapatellar_bursa_r'],
      evitar: [{ ids: ['femur_r'], aviso: 'A ponta encostou no fêmur: recue.' }],
      certo: 'Ponta no recesso: com derrame, é aqui que se aspira.',
    },
    {
      id: 'baker', nome: 'Aspiração do cisto de Baker', vista: 'poplitea', modo: 'no-plano', anguloDeg: 20, lado: -1,
      texto: 'Por trás, eixo curto: o cisto entre o semimembranoso e a cabeça medial do gastrocnêmio. A agulha entra pelo lado de dentro, no plano, longe do feixe poplíteo, até o meio do cisto.',
      perto: { ids: ['semimembranosus_muscle_r', 'medial_head_of_gastrocnemius_r'], mm: 4 },
      evitar: [
        { ids: ['popliteal_artery_r'], aviso: 'A ponta está na artéria poplítea: pare, recue e comprima.' },
        { ids: ['popliteal_vein_r'], aviso: 'A ponta está na veia poplítea: recue.' },
        { ids: ['tibial_nerve_r'], aviso: 'A ponta tocou o nervo tibial: recue.' },
      ],
      certo: 'Ponta no cisto: aspire até ele murchar (com o paciente "Cisto de Baker" escolhido, o líquido está lá).',
    },
    {
      id: 'isquiatico-popliteo', nome: 'Bloqueio do isquiático no poplíteo', vista: 'poplitea', modo: 'no-plano', anguloDeg: 25, lado: 1,
      texto: 'Por trás, eixo curto, acima da prega: o nervo tibial e o fibular comum, por cima e por fora da artéria e da veia poplíteas. A agulha entra pelo lado de fora, no plano, até os nervos.',
      perto: { ids: ['tibial_nerve_r', 'common_fibular_nerve_r'], mm: 3 },
      evitar: [
        { ids: ['popliteal_artery_r'], aviso: 'A ponta está na artéria poplítea: pare, recue e comprima.' },
        { ids: ['popliteal_vein_r'], aviso: 'A ponta está na veia poplítea: recue.' },
      ],
      certo: 'Ponta junto dos nervos, sem entrar neles: o líquido deve envolver os dois.',
    },
  ],
}
