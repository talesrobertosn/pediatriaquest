import { TECIDO } from '../../cena/tecidos'
import type { CaixaCena } from '../../cena/voxelizar'
import { papelPadrao } from '../papel'
import type { Regiao } from '../tipos'

/** Punho direito: do terço distal do antebraço à base dos metacarpos (mm do atlas). */
const CAIXA: CaixaCena = { min: [-335, -75, 790], max: [-200, 70, 935], espacamentoMm: 0.6 }

/**
 * O punho direito (04/12/2026). As malhas dos músculos do antebraço trazem os tendões até os dedos; o tendão sai
 * pela espessura (voxelizar.ts, tendaoRaioMm). Cortes, profundidades e frequências: ajustes de quem examina, sem
 * valor normal, listados em docs/ultrassom/REVISAR.md.
 */
export const PUNHO: Regiao = {
  id: 'punho',
  nome: 'Punho direito',
  artigo: 'o punho',
  grupo: 'Membro superior',
  resumo: 'Túnel do carpo, canal de Guyon, compartimentos extensores e escafossemilunar',
  caixa: CAIXA,
  versao: 'punho-v1',
  camadas: ['bone', 'muscle', 'connective', 'fascia', 'vessel', 'nerve'],
  camera: [-120, -400, 140],
  distanciaCamera: 360,
  tendaoRaioMm: 3,
  subcutaneoMm: 2.5,
  // Entre os tendões sobra vão (o tendão não cresce como o músculo): tecido frouxo e gorduroso, mais escuro que eles.
  tecidoDoVao: TECIDO.gorduraSubcutanea,
  papel: papelPadrao({ caixa: CAIXA, excluir: /capsule|interosseous_metacarpal|transverse_metacarpal/ }),
  tendoes: {},
  vistas: [
    {
      id: 'tunel-do-carpo', nome: 'Nervo mediano no túnel do carpo',
      procure: 'O mediano oval, em favo de mel, logo abaixo do retináculo dos flexores, por cima dos tendões flexores.',
      alvo: 'median_nerve_r', recorte: { z: [846, 862] }, rotacaoDeg: 90, profundidadeMm: 25, frequenciaMHz: 14, caminhoMaisCurto: true,
      trilho: {
        deMm: -30, ateMm: 30, de: 'Antebraço', ate: 'Palma',
        paradas: [
          { mm: -30, texto: 'Antebraço distal: o mediano corre entre os flexores superficial e profundo dos dedos, por cima do pronador quadrado, com o rádio e a ulna no fundo.' },
          { mm: -18, texto: 'Prega do punho: o rádio e a ulna terminam, e o retináculo dos flexores começa a aparecer como uma faixa fina por cima dos tendões.' },
          { mm: -6, texto: 'Entrada do túnel do carpo, com o escafoide do lado radial: é aqui que se mede a área do mediano.' },
          { mm: 8, texto: 'Meio do túnel: os tendões flexores e o mediano juntos sob o retináculo, com o pisiforme do lado ulnar e o capitato no fundo.' },
          { mm: 19, texto: 'Saída do túnel, no hâmulo do hamato: os músculos tenares e hipotenares surgem dos dois lados.' },
          { mm: 30, texto: 'Palma: o mediano já se abriu nos ramos digitais, entre os tendões que seguem para os dedos, sobre os metacarpos.' },
        ],
      },
    },
    {
      id: 'mediano-antebraco', nome: 'Nervo mediano no antebraço distal',
      procure: 'O mediano entre o flexor superficial e o profundo dos dedos, antes de entrar no túnel.',
      alvo: 'median_nerve_r', recorte: { z: [895, 925] }, rotacaoDeg: 90, profundidadeMm: 30, frequenciaMHz: 13, caminhoMaisCurto: true,
    },
    {
      id: 'guyon', nome: 'Nervo e artéria ulnares no canal de Guyon',
      procure: 'Junto ao pisiforme: a artéria ulnar (aperte e veja as veias sumirem) e o nervo ulnar logo por dentro dela.',
      alvo: 'superficial_branch_of_ulnar_nerve_r', recorte: { z: [846, 862] }, rotacaoDeg: 90, profundidadeMm: 20, frequenciaMHz: 14, caminhoMaisCurto: true,
    },
    {
      id: 'flexores-longo', nome: 'Tendões flexores no eixo longo',
      procure: 'Os tendões fibrilares paralelos atravessando o túnel do carpo, com o mediano por cima.',
      alvo: 'humero_ulnar_head_of_flexor_digitorum_superficialis_r', soTendao: true, recorte: { z: [846, 880] }, rotacaoDeg: 0, profundidadeMm: 25, frequenciaMHz: 13, caminhoMaisCurto: true,
    },
    {
      id: 'primeiro-compartimento', nome: 'Primeiro compartimento extensor',
      procure: 'Sobre o estiloide do rádio: o abdutor longo e o extensor curto do polegar na mesma bainha (De Quervain).',
      alvo: 'abductor_pollicis_longus_r', soTendao: true, recorte: { z: [855, 885] }, rotacaoDeg: 90, profundidadeMm: 20, frequenciaMHz: 14, caminhoMaisCurto: true,
    },
    {
      id: 'extensores', nome: 'Tendões extensores no dorso',
      procure: 'No dorso, sob o retináculo: os tendões dos extensores dos dedos lado a lado, sobre o rádio distal.',
      alvo: 'extensor_digitorum_r', soTendao: true, recorte: { z: [855, 885] }, rotacaoDeg: 90, profundidadeMm: 20, frequenciaMHz: 14, caminhoMaisCurto: true,
    },
    {
      id: 'escafossemilunar', nome: 'Ligamento escafossemilunar dorsal',
      procure: 'Entre o escafoide e o semilunar, no dorso: a faixa fibrilar curta que une os dois ossos.',
      alvo: 'scapholunate_interosseous_ligament_r', rotacaoDeg: 90, profundidadeMm: 20, frequenciaMHz: 14, caminhoMaisCurto: true,
    },
    {
      id: 'lister', nome: 'Extensor longo do polegar e tubérculo de Lister',
      procure: 'No terceiro compartimento: o extensor longo do polegar contornando o tubérculo de Lister, a saliência óssea logo radial a ele.',
      alvo: 'extensor_pollicis_longus_r', soTendao: true, recorte: { z: [840, 875] }, rotacaoDeg: 90, profundidadeMm: 20, frequenciaMHz: 14, caminhoMaisCurto: true,
    },
    {
      id: 'ulnar-do-carpo', nome: 'Extensor ulnar do carpo',
      procure: 'O extensor ulnar do carpo no sulco da ulna (sexto compartimento), preso pela bainha. Na supinação, veja se ele escapa do sulco.',
      alvo: 'humeral_head_of_extensor_carpi_ulnaris_r', soTendao: true, recorte: { z: [845, 880] }, rotacaoDeg: 90, profundidadeMm: 20, frequenciaMHz: 14, caminhoMaisCurto: true,
    },
    {
      id: 'flexor-radial', nome: 'Flexor radial do carpo',
      procure: 'O flexor radial do carpo, radial ao túnel, sobre o escafoide e o trapézio, com a artéria radial ao lado.',
      alvo: 'flexor_carpi_radialis_r', soTendao: true, recorte: { z: [840, 880] }, rotacaoDeg: 90, profundidadeMm: 20, frequenciaMHz: 14, caminhoMaisCurto: true,
    },
  ],
  procedimentos: [
    {
      id: 'tunel-do-carpo', nome: 'Infiltração do túnel do carpo', vista: 'tunel-do-carpo', modo: 'no-plano', anguloDeg: 20, lado: -1,
      texto: 'Eixo curto no punho: o mediano oval e pontilhado sob o retináculo, os flexores embaixo dele. A agulha entra pelo lado ulnar, no plano, por baixo da artéria e do nervo ulnares, até ficar entre o mediano e os flexores.',
      perto: { ids: ['median_nerve_r'], mm: 2 },
      evitar: [
        { ids: ['ulnar_artery_r'], aviso: 'A ponta está na artéria ulnar: recue e comprima.' },
        { ids: ['ulnar_nerve_r'], aviso: 'A ponta tocou o nervo ulnar: recue.' },
      ],
      certo: 'Ponta junto do mediano, sem entrar nele: o líquido deve descolar o nervo dos tendões.',
    },
    {
      id: 'de-quervain', nome: 'Infiltração do primeiro compartimento', vista: 'primeiro-compartimento', modo: 'no-plano', anguloDeg: 15, lado: 1,
      texto: 'Eixo curto sobre o processo estiloide do rádio: o abdutor longo e o extensor curto do polegar dentro da bainha. A agulha entra no plano, rasa, até a bainha, sem entrar no tendão.',
      perto: { ids: ['abductor_pollicis_longus_r', 'extensor_pollicis_brevis_r'], mm: 1.5 },
      evitar: [
        { ids: ['radial_artery_r'], aviso: 'A ponta está na artéria radial: recue e comprima.' },
      ],
      certo: 'Ponta na bainha, junto dos tendões: o líquido deve formar um halo em volta deles.',
    },
  ],
  nervos: [
    { nome: 'Nervos do punho', ids: ['median_nerve_r', 'ulnar_nerve_r', 'superficial_branch_of_ulnar_nerve_r', 'deep_branch_of_ulnar_nerve_r', 'superficial_branch_of_radial_nerve_r', 'palmar_branch_of_median_nerve_r'] },
  ],
  vistaInicial: 'tunel-do-carpo',
}
