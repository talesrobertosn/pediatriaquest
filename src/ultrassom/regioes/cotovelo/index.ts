import type { CaixaCena } from '../../cena/voxelizar'
import { papelPadrao } from '../papel'
import type { Regiao } from '../tipos'

/** Cotovelo direito: do terço distal do braço ao terço proximal do antebraço (mm do atlas). */
const CAIXA: CaixaCena = { min: [-300, -55, 1020], max: [-160, 95, 1170], espacamentoMm: 0.7 }

/** O cotovelo direito (04/12/2026). Ajustes de quem examina, sem valor normal: ver docs/ultrassom/REVISAR.md. */
export const COTOVELO: Regiao = {
  id: 'cotovelo',
  nome: 'Cotovelo direito',
  artigo: 'o cotovelo',
  grupo: 'Membro superior',
  resumo: 'Bíceps distal, epicôndilos, nervo ulnar no túnel cubital e nervo radial',
  caixa: CAIXA,
  versao: 'cotovelo-v1',
  camadas: ['bone', 'muscle', 'connective', 'fascia', 'vessel', 'nerve'],
  camera: [-260, -380, 120],
  distanciaCamera: 400,
  tendaoRaioMm: 3.2,
  subcutaneoMm: 3.5,
  papel: papelPadrao({ caixa: CAIXA, excluir: /capsule/, bolsas: /bicipitoradial|olecranon/ }),
  tendoes: {},
  vistas: [
    {
      id: 'biceps-distal', nome: 'Tendão distal do bíceps',
      procure: 'Na fossa cubital: o tendão fibrilar mergulhando até a tuberosidade do rádio, com a artéria braquial por dentro.',
      alvo: 'long_head_of_biceps_brachii_r', soTendao: true, recorte: { z: [1050, 1095] }, rotacaoDeg: 0, profundidadeMm: 40, frequenciaMHz: 11, caminhoMaisCurto: true,
    },
    {
      id: 'epicondilo-lateral', nome: 'Epicôndilo lateral',
      procure: 'O tendão extensor comum saindo do epicôndilo lateral, com o ligamento colateral radial logo embaixo.',
      alvo: 'radial_collateral_ligament_r', rotacaoDeg: 0, profundidadeMm: 30, frequenciaMHz: 13, caminhoMaisCurto: true,
    },
    {
      id: 'epicondilo-medial', nome: 'Epicôndilo medial',
      procure: 'O tendão flexor comum e, mais fundo, o ligamento colateral ulnar até o processo coronoide.',
      alvo: 'ulnar_collateral_ligament_r', rotacaoDeg: 0, profundidadeMm: 30, frequenciaMHz: 13, caminhoMaisCurto: true,
    },
    {
      id: 'tunel-cubital', nome: 'Nervo ulnar no túnel cubital',
      procure: 'Atrás do epicôndilo medial: o ulnar oval, em favo de mel, junto ao osso.',
      alvo: 'ulnar_nerve_r', recorte: { z: [1085, 1115] }, rotacaoDeg: 90, profundidadeMm: 20, frequenciaMHz: 14, caminhoMaisCurto: true,
      trilho: {
        deMm: -30, ateMm: 30, de: 'Braço', ate: 'Antebraço',
        paradas: [
          { mm: -30, texto: 'Braço distal: o ulnar desce colado à cabeça medial do tríceps, atrás do septo intermuscular medial.' },
          { mm: -12, texto: 'Acima do cotovelo: o úmero aparece no fundo e o nervo se aproxima do epicôndilo medial.' },
          { mm: 0, texto: 'Sulco do epicôndilo medial: o ulnar fica logo atrás do osso, superficial e fácil de comprimir. Lugar clássico de medida.' },
          { mm: 15, texto: 'Túnel cubital: o nervo entra entre as cabeças umeral e ulnar do flexor ulnar do carpo, sob o arco que as une.' },
          { mm: 30, texto: 'Antebraço proximal: o ulnar segue entre o flexor ulnar do carpo e o flexor profundo dos dedos.' },
        ],
      },
    },
    {
      id: 'nervo-radial', nome: 'Ramo profundo do nervo radial',
      procure: 'Entrando no supinador (arcada de Frohse), entre as duas cabeças do músculo, sobre o colo do rádio.',
      alvo: 'deep_branch_of_radial_nerve_r', recorte: { z: [1055, 1090] }, rotacaoDeg: 90, profundidadeMm: 35, frequenciaMHz: 12, caminhoMaisCurto: true,
    },
    {
      id: 'mediano-braquial', nome: 'Nervo mediano e artéria braquial',
      procure: 'Acima da prega do cotovelo: a artéria braquial pulsátil, as veias que somem com a pressão e o mediano por dentro.',
      alvo: 'brachial_artery_r', recorte: { z: [1095, 1130] }, rotacaoDeg: 90, profundidadeMm: 35, frequenciaMHz: 12, caminhoMaisCurto: true,
    },
    {
      id: 'triceps', nome: 'Tríceps e olécrano',
      procure: 'Por trás: o tendão do tríceps chegando ao olécrano, com a fossa do olécrano e o coxim de gordura mais fundo.',
      alvo: 'medial_head_of_triceps_brachii_r', soTendao: true, recorte: { z: [1095, 1140] }, rotacaoDeg: 0, profundidadeMm: 35, frequenciaMHz: 12, caminhoMaisCurto: true,
    },
    {
      id: 'recesso-anterior', nome: 'Recesso anterior do cotovelo',
      procure: 'As fossas coronoide e radial com o coxim gorduroso anterior, brilhante, sobre a cartilagem hipoecoica da tróclea e do capítulo. O derrame levanta o coxim.',
      alvo: 'humerus_r', recorte: { z: [1088, 1115], y: [-5, 32] }, rotacaoDeg: 90, profundidadeMm: 40, frequenciaMHz: 11, caminhoMaisCurto: true,
    },
    {
      id: 'recesso-posterior', nome: 'Recesso posterior do cotovelo',
      procure: 'A fossa do olécrano no eixo longo, com o coxim gorduroso posterior brilhante sob o tríceps. Com o cotovelo meio fletido, o líquido corre para cá.',
      alvo: 'humerus_r', recorte: { z: [1092, 1120], y: [38, 60] }, rotacaoDeg: 0, profundidadeMm: 35, frequenciaMHz: 12, phiDeg: 180,
    },
    {
      id: 'anular', nome: 'Ligamento anular e cabeça do rádio',
      procure: 'A cabeça do rádio abraçada pelo ligamento anular, faixa fibrilar fina sobre o osso. Ao pronar e supinar, a cabeça gira por baixo dele.',
      alvo: 'annular_ligament_of_radius_r', rotacaoDeg: 0, profundidadeMm: 25, frequenciaMHz: 13, caminhoMaisCurto: true,
    },
  ],
  manobras: [
    {
      id: 'ulnar-instavel', nome: 'Luxação do nervo ulnar', vista: 'tunel-cubital', de: 'Estendido', ate: 'Fletido',
      texto: 'Eixo curto no sulco atrás do epicôndilo medial. Peça para fletir o cotovelo devagar, sem tirar o transdutor do lugar.',
      fim: 'No normal, o nervo fica no sulco. Quando é instável, ele sobe e passa por cima da ponta do epicôndilo com a flexão, às vezes com um ressalto que o paciente sente.',
      movimentos: [{ ids: ['ulnar_nerve_r'], mm: [2, -6, 0], z: [1085, 1125] }],
    },
  ],
  procedimentos: [
    {
      id: 'epicondilite', nome: 'Infiltração peritendínea do epicôndilo lateral', vista: 'epicondilo-lateral', modo: 'no-plano', anguloDeg: 20, lado: -1,
      texto: 'Eixo longo sobre o epicôndilo lateral: o tendão extensor comum em leque saindo do osso. A agulha entra pela ponta distal do transdutor e vai no plano até a superfície do tendão, na origem, sem entrar no osso.',
      perto: { ids: ['radial_collateral_ligament_r', 'extensor_carpi_radialis_brevis_r'], mm: 3 },
      evitar: [
        { ids: ['humerus_r'], aviso: 'A ponta encostou no epicôndilo: recue um pouco.' },
      ],
      certo: 'Ponta junto da origem do extensor comum: é ali que se faz a infiltração ou o agulhamento.',
    },
  ],
  nervos: [
    { nome: 'Nervos do cotovelo', ids: ['median_nerve_r', 'ulnar_nerve_r', 'radial_nerve_r', 'deep_branch_of_radial_nerve_r', 'superficial_branch_of_radial_nerve_r'] },
  ],
  vistaInicial: 'biceps-distal',
}
